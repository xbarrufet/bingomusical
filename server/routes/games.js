const crypto = require('crypto');
const { findGame, saveGame, savePlayback, listOpenGames, touchParticipant, tokenHash } = require('../db/repositories');
const { allPlaylists } = require('../services/playlist-service');
const { publicGame, createCard, syncDrawnMarks, cardPattern } = require('../services/game-service');
const { loadSpotifyPlaylist, playSpotifySong, pauseSpotify, resumeSpotify, spotifyPlaybackProgress } = require('../services/spotify-service');
const { ensureLyrics, lyricsMode, lyricsPayload, prefetchBatch } = require('../lyrics');
const { startPlayback, pausePlayback, resumePlayback, setOffset, applyProgress } = require('../playback');
const { authenticateOrganizer } = require('../auth/organizer-auth');
const { body, send } = require('../response');
const { minimumPlaylistSongs, maximumPlaylistSongs } = require('../config');
const { getGame, publicCatalog } = require('../games-catalog');

const PLAYBACK_SYNC_INTERVAL_MS = 12000;
const LYRICS_DRAW_WAIT_MS = 2500;
const lastPlaybackSync = new Map();

// Corregeix el rellotge de la cançó amb la posició real de Spotify (com a molt un cop cada 12 s per partida).
async function syncPlayback(game) {
  const last = game.drawn.at(-1);
  if (game.status !== 'playing' || game.paused || !last?.spotifyUri || !game.playback || game.playback.pausedAt || !game.hostId || lyricsMode(game) === 'off') return;
  const now = Date.now();
  if (now - (lastPlaybackSync.get(game.id) || 0) < PLAYBACK_SYNC_INTERVAL_MS) return;
  lastPlaybackSync.set(game.id, now);
  const previousStartedAt = game.playback.startedAt;
  try {
    const progress = await spotifyPlaybackProgress(game.hostId);
    if (!progress?.isPlaying || progress.uri !== last.spotifyUri) return;
    if (applyProgress(game.playback, progress.progressMs)) await savePlayback(game, previousStartedAt);
  } catch {}
}

function normalizePlaylistNumbers(playlist) {
  if (!playlist?.songs?.length) return playlist;
  return { ...playlist, songs: playlist.songs.map((song, index) => ({ ...song, number: index + 1 })) };
}

async function requireOrganizer(req, res, game) {
  const user = await authenticateOrganizer(req);
  if (!user) { send(res, 401, { error: 'Cal iniciar sessió com a organitzador', code: 'organizer_auth_required' }); return null; }
  if (!user.testBypass && game && game.hostId !== user.id) { send(res, 403, { error: 'No tens permisos sobre aquesta partida' }); return null; }
  return user;
}

async function handle(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean);
  if (req.method === 'GET' && parts.length === 2) {
    const organizer = await requireOrganizer(req, res);
    if (!organizer) return true;
    return send(res, 200, { games: await listOpenGames(organizer.testBypass ? null : organizer.id) });
  }
  if (req.method === 'GET' && parts.length === 3 && parts[2] === 'catalog') {
    const organizer = await requireOrganizer(req, res);
    if (!organizer) return true;
    return send(res, 200, publicCatalog());
  }
  if (req.method === 'POST' && parts.length === 2) {
    const organizer = await requireOrganizer(req, res);
    if (!organizer) return true;
    const data = await body(req);
    const gameType = String(data.gameType || 'bingo');
    const definition = getGame(gameType);
    if (!definition) return send(res, 400, { error: `Joc desconegut: ${gameType}` });
    if (!definition.available) return send(res, 400, { error: `El joc ${definition.name} encara no està disponible`, field: 'gameType' });
    const config = definition.normalizeConfig(data.config);
    let playlist = allPlaylists().find(item => item.id === String(data.playlistId || ''));
    if (!playlist && String(data.playlistId || '').startsWith('spotify-')) playlist = { id: String(data.playlistId), file: null, name: String(data.playlistName || 'Playlist de Spotify'), description: String(data.playlistDescription || 'Playlist de Spotify'), spotifyUrl: String(data.spotifyUrl || `https://open.spotify.com/playlist/${String(data.playlistId).replace(/^spotify-/, '')}`), songCount: Number(data.songCount || 0), songs: [] };
    if (!playlist) return send(res, 400, { error: 'Selecciona una playlist vàlida' });
    const playlistCount = playlist.songs.length || Number(playlist.songCount || 0);
    if (playlistCount < minimumPlaylistSongs() || playlistCount > maximumPlaylistSongs()) return send(res, 400, { error: `La playlist ha de tenir entre ${minimumPlaylistSongs()} i ${maximumPlaylistSongs()} cançons` });
    const configErrors = definition.validate(config, { songCount: playlistCount });
    if (!configErrors.length && gameType === 'bingo') {
      const capacities = Array.from({ length: config.columns }, (_, column) => Math.floor(playlistCount / config.columns) + (column < playlistCount % config.columns ? 1 : 0));
      try { cardPattern(capacities, config.rows, config.numbersPerRow); } catch { configErrors.push({ field: 'numbersPerRow', message: 'Amb aquesta combinació de files, columnes i caselles per fila no es pot generar un cartró vàlid' }); }
    }
    if (configErrors.length) return send(res, 400, { error: configErrors[0].message, field: configErrors[0].field, errors: configErrors });
    playlist = normalizePlaylistNumbers(playlist);
    const players = (Array.isArray(data.players) ? data.players : []).map(name => String(name).trim()).filter(Boolean).slice(0, 40);
    const requestedFields = Array.isArray(data.cardFields) ? data.cardFields : ['number', 'title', 'artist'];
    const cardFields = ['number', 'title', 'artist'].filter(field => requestedFields.includes(field));
    if (!cardFields.length) return send(res, 400, { error: 'Selecciona com a mínim un camp del cartró' });
    const id = crypto.randomBytes(3).toString('hex').toUpperCase();
    const game = { id, groupId: id, hostId: organizer.testBypass ? null : organizer.id, gameType, config, playlist, cardFields, maxSongs: playlistCount, status: 'lobby', drawn: [], paused: false, revealed: false, createdAt: Date.now(), players: players.map(name => ({ id: crypto.randomUUID(), name, connected: false, card: null })) };
    await saveGame(game);
    return send(res, 201, publicGame(game));
  }
  if (parts.length < 2) return false;
  const game = await findGame(parts[2]);
  if (!game) return send(res, 404, { error: 'Partida no trobada' });
  if (req.method === 'GET' && parts.length === 3) {
    const audience = url.searchParams.get('view') || 'admin';
    if (audience === 'admin' && !await requireOrganizer(req, res, game)) return true;
    if (audience === 'screen') await syncPlayback(game);
    return send(res, 200, publicGame(game, audience));
  }
  if (req.method === 'GET' && parts.length === 4 && parts[3] === 'lyrics') {
    return send(res, 200, await lyricsPayload(game));
  }
  if (parts.length < 3) return false;
  if (req.method !== 'POST') return false;
  if (parts[3] === 'close') {
    const organizer = await requireOrganizer(req, res, game);
    if (!organizer) return true;
    if (game.status === 'playing') { try { await pauseSpotify(organizer.id); } catch {} }
    game.status = 'finished'; game.paused = false;
    await saveGame(game);
    return send(res, 200, publicGame(game));
  }
  if (game.status === 'finished') return send(res, 409, { error: 'Partida finalitzada', code: 'game_finished' });
  if (parts[3] === 'lyrics' && parts[4] === 'prefetch') {
    const organizer = await requireOrganizer(req, res, game);
    if (!organizer) return true;
    if (lyricsMode(game) === 'off') return send(res, 200, await prefetchBatch(game));
    if (!game.playlist.songs?.length) {
      if (!game.playlist.spotifyUrl && !String(game.playlist.id || '').startsWith('spotify-')) return send(res, 200, { mode: lyricsMode(game), done: 0, total: 0, found: 0, missing: 0, pending: 0, fetched: 0, tookMs: 0 });
      game.playlist = await loadSpotifyPlaylist(game.playlist.spotifyUrl || game.playlist.id.replace(/^spotify-/, ''), organizer.id);
      game.maxSongs = game.playlist.songs.length;
      await saveGame(game);
    }
    const data = await body(req);
    return send(res, 200, await prefetchBatch(game, { offset: data.offset }));
  }
  if (parts[3] === 'lyrics' && parts[4] === 'offset') {
    const organizer = await requireOrganizer(req, res, game);
    if (!organizer) return true;
    const data = await body(req);
    game.playback ||= startPlayback(null, Date.now());
    const hasAbsolute = data.offsetMs !== undefined && data.offsetMs !== null;
    const offsetMs = setOffset(game.playback, hasAbsolute ? data.offsetMs : (game.playback.offsetMs || 0) + (Number(data.deltaMs) || 0));
    await saveGame(game);
    return send(res, 200, { offsetMs });
  }
  if (parts[3] === 'start') {
    const organizer = await requireOrganizer(req, res, game);
    if (!organizer) return true;
    if (game.status === 'playing') return send(res, 409, { error: 'La partida ja ha començat' });
    const data = await body(req);
    if (data.playlistId) {
      let selected = allPlaylists().find(item => item.id === String(data.playlistId));
      if (String(data.playlistId).startsWith('spotify-')) selected = { id: String(data.playlistId), file: null, name: String(data.playlistName || 'Playlist de Spotify'), description: String(data.playlistDescription || 'Playlist de Spotify'), spotifyUrl: String(data.spotifyUrl || `https://open.spotify.com/playlist/${String(data.playlistId).replace(/^spotify-/, '')}`), songCount: Number(data.songCount || 0), songs: [] };
      if (!selected) return send(res, 400, { error: 'Selecciona una playlist vàlida' });
      const selectedCount = selected.songs.length || Number(selected.songCount || 0);
      if (selectedCount < minimumPlaylistSongs() || selectedCount > maximumPlaylistSongs()) return send(res, 400, { error: `La playlist ha de tenir entre ${minimumPlaylistSongs()} i ${maximumPlaylistSongs()} cançons` });
      if (game.drawn.length || game.players.some(player => player.card)) return send(res, 409, { error: 'No pots canviar la playlist quan la partida ja ha començat' });
      game.playlist = normalizePlaylistNumbers(selected);
    }
    if (!game.playlist.songs?.length) game.playlist = await loadSpotifyPlaylist(game.playlist.spotifyUrl || game.playlist.id.replace(/^spotify-/, ''), organizer.id);
    game.maxSongs = game.playlist.songs.length;
    const connectedPlayers = game.players.filter(player => player.connected || (player.lastSeenAt && Date.now() - player.lastSeenAt < 30000));
    if (!connectedPlayers.length) return send(res, 400, { error: 'Encara no hi ha cap jugador connectat' });
    try { connectedPlayers.forEach(player => { if (!player.card) player.card = createCard(game, player.id); }); } catch (error) { return send(res, 400, { error: error.message }); }
    game.status = 'playing';
    await saveGame(game);
    return send(res, 200, publicGame(game));
  }
  if (parts[3] === 'join') {
    const data = await body(req);
    const requestedName = String(data.name || '').trim().replace(/\s+/g, ' ');
    let player = game.players.find(p => p.id === data.playerId) || game.players[Number(String(data.playerId || '').replace(/^p/, '')) - 1] || game.players.find(p => p.name.toLowerCase() === requestedName.toLowerCase());
    if (!player && requestedName && game.players.length < 40) {
      if (game.players.some(p => p.name.toLowerCase() === requestedName.toLowerCase())) return send(res, 409, { error: 'Aquest nom ja està en ús. Tria’n un altre.' });
      player = { id: crypto.randomUUID(), name: requestedName, connected: false, card: null };
      game.players.push(player);
    }
    if (!player && requestedName && game.status === 'playing') return send(res, 409, { error: 'La partida és plena i no admet més jugadors' });
    if (!player) return send(res, 400, { error: 'Aquest jugador no forma part de la partida' });
    const recoveryByName = game.status === 'playing' && !data.playerId && Boolean(requestedName);
    const wasPreconfigured = !player.joinTokenHash;
    let joinToken = String(data.joinToken || '');
    if (player.joinTokenHash) {
      if (recoveryByName) { joinToken = crypto.randomBytes(24).toString('hex'); player.joinTokenHash = tokenHash(joinToken); }
      else if (!joinToken || player.joinTokenHash !== tokenHash(joinToken)) return send(res, 401, { error: 'Token de jugador invàlid', code: 'participant_auth_required' });
    } else {
      joinToken = crypto.randomBytes(24).toString('hex');
      player.joinTokenHash = tokenHash(joinToken);
    }
    const legacyPreconfiguredPlayer = wasPreconfigured && Boolean(data.playerId) && !requestedName;
    player.connected = true; player.connectedAt = Date.now(); player.lastSeenAt = Date.now();
    if (legacyPreconfiguredPlayer && !player.card) {
      try { player.card = createCard(game, player.id); game.status = 'playing'; } catch (error) { return send(res, 400, { error: error.message }); }
    }
    if (game.status === 'playing') {
      if (!player.card) { try { player.card = createCard(game, player.id); } catch (error) { return send(res, 400, { error: error.message }); } }
      else syncDrawnMarks(game, player.card);
    }
    await saveGame(game); await touchParticipant(game.id, player.id, joinToken);
    return send(res, 200, { player: { id: player.id, name: player.name }, joinToken, card: player.card, game: publicGame(game, 'player') });
  }
  if (parts[3] === 'playlist') {
    const organizer = await requireOrganizer(req, res, game);
    if (!organizer) return true;
    const data = await body(req);
    let playlist = allPlaylists().find(item => item.id === String(data.playlistId || ''));
    if (String(data.playlistId || '').startsWith('spotify-')) playlist = { id: String(data.playlistId), file: null, name: String(data.playlistName || 'Playlist de Spotify'), description: String(data.playlistDescription || 'Playlist de Spotify'), spotifyUrl: String(data.spotifyUrl || `https://open.spotify.com/playlist/${String(data.playlistId).replace(/^spotify-/, '')}`), songCount: Number(data.songCount || 0), songs: [] };
    if (!playlist) return send(res, 400, { error: 'Selecciona una playlist vàlida' });
    const playlistCount = playlist.songs.length || Number(playlist.songCount || 0);
    if (playlistCount < minimumPlaylistSongs() || playlistCount > maximumPlaylistSongs()) return send(res, 400, { error: `La playlist ha de tenir entre ${minimumPlaylistSongs()} i ${maximumPlaylistSongs()} cançons` });
    playlist = normalizePlaylistNumbers(playlist);
    if (game.drawn.length || game.players.some(player => player.card)) return send(res, 409, { error: 'No pots canviar la playlist quan la partida ja ha començat' });
    game.playlist = playlist; game.maxSongs = playlist.songs.length; await saveGame(game);
    return send(res, 200, publicGame(game));
  }
  if (parts[3] === 'heartbeat') {
    const data = await body(req);
    if (!await touchParticipant(game.id, data.playerId, data.joinToken)) return send(res, 401, { error: 'Token de jugador invàlid', code: 'participant_auth_required' });
    return send(res, 200, { ok: true, at: Date.now() });
  }
  if (parts[3] === 'mark') {
    const data = await body(req);
    if (!await touchParticipant(game.id, data.playerId, data.joinToken)) return send(res, 401, { error: 'Token de jugador invàlid', code: 'participant_auth_required' });
    const player = game.players.find(item => item.id === data.playerId);
    const cell = player?.card?.cells?.find(item => item.id === String(data.cellId || ''));
    if (!cell || cell.empty) return send(res, 404, { error: 'Casella no trobada' });
    cell.marked = Boolean(data.marked);
    await saveGame(game);
    return send(res, 200, { ok: true, cell: { id: cell.id, marked: cell.marked } });
  }
  const organizer = await requireOrganizer(req, res, game);
  if (!organizer) return true;
  if (parts[3] === 'pause') { await pauseSpotify(organizer.id); game.paused = true; pausePlayback(game.playback); await saveGame(game); return send(res, 200, publicGame(game)); }
  if (parts[3] === 'resume') { await resumeSpotify(organizer.id); game.paused = false; resumePlayback(game.playback); await saveGame(game); return send(res, 200, publicGame(game)); }
  if (parts[3] === 'reveal') {
    if (!game.drawn.length) return send(res, 400, { error: 'Encara no hi ha cap cançó per revelar' });
    game.revealed = true; game.drawn.at(-1).revealed = true; await saveGame(game); return send(res, 200, publicGame(game));
  }
  if (parts[3] === 'draw') {
    if (game.drawn.length >= game.maxSongs) return send(res, 400, { error: 'Ja s’han extret totes les cançons configurades' });
    const remaining = game.playlist.songs.filter(song => !game.drawn.some(d => d.title === song.title && d.artist === song.artist));
    const selected = remaining[Math.floor(Math.random() * remaining.length)];
    // La lletra es busca en paral·lel a la reproducció; no la retarda i, si falla, la jugada continua.
    const lyricsTask = lyricsMode(game) === 'off' ? null : ensureLyrics(selected);
    const playback = await playSpotifySong(game, selected, organizer.id);
    game.paused = false; game.revealed = false;
    game.playback = startPlayback(game.playback, Date.now());
    game.drawn.push({ number: game.drawn.length + 1, playlistNumber: selected.number, title: selected.title, artist: selected.artist, year: playback.year || selected.year || null, image: playback.image, spotifyUri: playback.uri, durationMs: playback.durationMs || selected.durationMs || null, at: Date.now(), revealed: false });
    if (lyricsTask) await Promise.race([lyricsTask, new Promise(resolve => setTimeout(resolve, LYRICS_DRAW_WAIT_MS))]);
    await saveGame(game);
    return send(res, 200, publicGame(game));
  }
  return false;
}
module.exports = { handle };
