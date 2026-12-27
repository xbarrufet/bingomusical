const crypto = require('crypto');
const { findGame, saveGame, touchParticipant, tokenHash } = require('../db/repositories');
const { allPlaylists } = require('../services/playlist-service');
const { publicGame, createCard } = require('../services/game-service');
const { playSpotifySong, pauseSpotify, resumeSpotify } = require('../services/spotify-service');
const { authenticateOrganizer } = require('../auth/organizer-auth');
const { body, send } = require('../response');

async function requireOrganizer(req, res, game) {
  const user = await authenticateOrganizer(req);
  if (!user) { send(res, 401, { error: 'Cal iniciar sessió com a organitzador', code: 'organizer_auth_required' }); return null; }
  if (!user.testBypass && game && game.hostId !== user.id) { send(res, 403, { error: 'No tens permisos sobre aquesta partida' }); return null; }
  return user;
}

async function handle(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean);
  if (req.method === 'POST' && parts.length === 2) {
    const organizer = await requireOrganizer(req, res);
    if (!organizer) return true;
    const data = await body(req);
    const playlist = allPlaylists().find(item => item.id === String(data.playlistId || ''));
    if (!playlist) return send(res, 400, { error: 'Selecciona una playlist vàlida' });
    if (playlist.songs.length < 25) return send(res, 400, { error: 'La playlist ha de tenir com a mínim 25 temes' });
    const players = (Array.isArray(data.players) ? data.players : []).map(name => String(name).trim()).filter(Boolean).slice(0, 40);
    if (!players.length) return send(res, 400, { error: 'Afegeix com a mínim un jugador' });
    const requestedFields = Array.isArray(data.cardFields) ? data.cardFields : ['number', 'title', 'artist'];
    const cardFields = ['number', 'title', 'artist'].filter(field => requestedFields.includes(field));
    if (!cardFields.length) return send(res, 400, { error: 'Selecciona com a mínim un camp del cartró' });
    const id = crypto.randomBytes(3).toString('hex').toUpperCase();
    const game = { id, groupId: id, hostId: organizer.testBypass ? null : organizer.id, playlist, cardFields, maxSongs: playlist.songs.length, status: 'lobby', drawn: [], paused: false, revealed: false, createdAt: Date.now(), players: players.map(name => ({ id: crypto.randomUUID(), name, connected: false, card: null })) };
    await saveGame(game);
    return send(res, 201, publicGame(game));
  }
  if (parts.length < 2) return false;
  const game = await findGame(parts[2]);
  if (!game) return send(res, 404, { error: 'Partida no trobada' });
  if (req.method === 'GET' && parts.length === 3) {
    const audience = url.searchParams.get('view') || 'admin';
    if (audience === 'admin' && !await requireOrganizer(req, res, game)) return true;
    return send(res, 200, publicGame(game, audience));
  }
  if (parts.length < 3) return false;
  if (req.method !== 'POST') return false;
  if (parts[3] === 'join') {
    const data = await body(req);
    const player = game.players.find(p => p.id === data.playerId) || game.players[Number(String(data.playerId || '').replace(/^p/, '')) - 1] || game.players.find(p => p.name.toLowerCase() === String(data.name || '').toLowerCase());
    if (!player) return send(res, 400, { error: 'Aquest jugador no forma part de la partida' });
    let joinToken = String(data.joinToken || '');
    if (player.joinTokenHash) {
      if (!joinToken || player.joinTokenHash !== tokenHash(joinToken)) return send(res, 401, { error: 'Token de jugador invàlid', code: 'participant_auth_required' });
    } else {
      joinToken = crypto.randomBytes(24).toString('hex');
      player.joinTokenHash = tokenHash(joinToken);
    }
    player.connected = true; player.connectedAt = Date.now(); player.lastSeenAt = Date.now(); if (!player.card) player.card = createCard(game, player.id); game.status = 'playing'; await saveGame(game); await touchParticipant(game.id, player.id, joinToken);
    return send(res, 200, { player: { id: player.id, name: player.name }, joinToken, card: player.card, game: publicGame(game, 'player') });
  }
  if (parts[3] === 'heartbeat') {
    const data = await body(req);
    if (!await touchParticipant(game.id, data.playerId, data.joinToken)) return send(res, 401, { error: 'Token de jugador invàlid', code: 'participant_auth_required' });
    return send(res, 200, { ok: true, at: Date.now() });
  }
  const organizer = await requireOrganizer(req, res, game);
  if (!organizer) return true;
  if (parts[3] === 'pause') { await pauseSpotify(organizer.id); game.paused = true; await saveGame(game); return send(res, 200, publicGame(game)); }
  if (parts[3] === 'resume') { await resumeSpotify(organizer.id); game.paused = false; await saveGame(game); return send(res, 200, publicGame(game)); }
  if (parts[3] === 'reveal') {
    if (!game.drawn.length) return send(res, 400, { error: 'Encara no hi ha cap cançó per revelar' });
    game.revealed = true; game.drawn.at(-1).revealed = true; await saveGame(game); return send(res, 200, publicGame(game));
  }
  if (parts[3] === 'draw') {
    if (game.drawn.length >= game.maxSongs) return send(res, 400, { error: 'Ja s’han extret totes les cançons configurades' });
    const remaining = game.playlist.songs.filter(song => !game.drawn.some(d => d.title === song.title && d.artist === song.artist));
    const selected = remaining[Math.floor(Math.random() * remaining.length)];
    const playback = await playSpotifySong(game, selected, organizer.id);
    game.paused = false; game.revealed = false;
    game.drawn.push({ number: game.drawn.length + 1, playlistNumber: selected.number, title: selected.title, artist: selected.artist, image: playback.image, spotifyUri: playback.uri, at: Date.now(), revealed: false });
    await saveGame(game);
    return send(res, 200, publicGame(game));
  }
  return false;
}
module.exports = { handle };
