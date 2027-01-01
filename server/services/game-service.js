// Regles de joc compartides entre versions: sense HTTP, sense auth i sense saber on es persisteix res
// (només es crida a repositories). Els errors de domini es llancen com a GameError.
const crypto = require('crypto');
const { saveGame, touchParticipant, tokenHash } = require('../db/repositories');
const { allPlaylists } = require('./playlist-service');
const core = require('../game');
const { publicGame, createCard, syncDrawnMarks } = core;
const { loadSpotifyPlaylist, playSpotifySong, pauseSpotify, resumeSpotify, listSpotifyDevices } = require('./spotify-service');
const { ensureLyrics, lyricsMode, lyricsPayload, prefetchBatch } = require('../lyrics/lyrics');
const { startPlayback, pausePlayback, resumePlayback, setOffset } = require('../lyrics/playback');
const { currentRound, currentHitster, pauseRoundTimer, resumeRoundTimer, startRound } = require('../rounds');
const { familyOf, getGame, maxPlayersFor, normalizePlaylistDisplay, isKaraoke, playlistLimitsFor } = require('../games-catalog');
const { GameError, fail } = require('./errors');
const { gameLog, sourceOf, logCardGenerated } = require('./game-log');
const {
  assertAcceptsPlayers,
  assertNotKaraoke,
  assertPlaylistSize,
  capPlaylist,
  effectiveCount,
  hasStarted,
  isSpotifyId,
  normalizePlaylistNumbers,
  noteFallback,
  playlistCount,
  spotifyPlaylistStub,
  syncPlayback
} = require('./game-support');
const { hitsterMusicAnswerCorrect, hitsterMusicExpected, hitsterMusicQuestion } = require('./hitster/questions');
const {
  answerHitster,
  confirmHitsterRound,
  hitsterTick,
  resolveHitsterAnswer,
  revealHitsterRound,
  startHitsterRound
} = require('./hitster/rounds');
const { createDiscoveryGame, limitDiscoveryPlaylist } = require('./discovery-service');
const { createBingoGame, markBingoCell, startBingoGame } = require('./bingo-service');
const { createHitsterCustomGame, createHitsterGame, markHitsterCell, setHitsterCorrectColor, startHitsterGame } = require('./hitster/game');
const { editHitsterCustomData, confirmHitsterCustomData } = require('./hitster/custom-review');
const LYRICS_DRAW_WAIT_MS = 2500;

// Comportament propi de cada família de joc (vegeu `family` a games-catalog.js); la resta de la façana és comuna.
//   start(game, data, organizer) → inicia la partida i retorna la vista
//   markCell(game, data, player) → marca una casella
//   tick(game)                   → avança el temps de la partida; retorna `true` si ha canviat i cal desar
//   timerRuns(game)              → el temps de la ronda corre (i per tant s'atura en pausar)
const FAMILIES = {
  bingo: {
    start: startBingoGame,
    markCell: markBingoCell,
    tick: async () => false,
    timerRuns: () => true
  },
  hitster: {
    start: game => startHitsterGame(game),
    markCell: markHitsterCell,
    tick: hitsterTick,
    timerRuns: game => currentHitster(game)?.status === 'answering'
  }
};
const familyHandlers = game => FAMILIES[familyOf(game)];

async function getGameView(game, audience, options = {}) {
  if (audience === 'screen') await syncPlayback(game);
  if (await familyHandlers(game)?.tick(game)) await saveGame(game);
  return publicGame(game, audience, options);
}
const getLyrics = game => lyricsPayload(game);

// Playlist escollida per l'organitzador: local/importada o una de Spotify (es carrega en iniciar la partida).
function resolvePlaylist(data, { spotifyFirst }) {
  const local = allPlaylists().find(item => item.id === String(data.playlistId || ''));
  const playlist = spotifyFirst
    ? isSpotifyId(data)
      ? spotifyPlaylistStub(data)
      : local
    : local || (isSpotifyId(data) ? spotifyPlaylistStub(data) : null);
  if (!playlist) fail(400, 'Selecciona una playlist vàlida');
  assertPlaylistSize(playlistCount(playlist));
  return playlist;
}

async function createGame(data, organizer) {
  const gameType = String(data.gameType || 'bingo');
  if (gameType === 'karaoke') return require('./karaoke-service').createKaraokeGame(organizer);
  const definition = getGame(gameType);
  if (!definition) fail(400, `Joc desconegut: ${gameType}`);
  if (!definition.available) fail(400, `El joc ${definition.name} encara no està disponible`, { field: 'gameType' });
  const configInput = gameType === 'discovery' ? { ...definition.defaults(), ...(data.config || {}) } : data.config;
  const config = definition.normalizeConfig(configInput);
  if (gameType === 'hitster-bso') return createHitsterGame({ data, config, gameType }, organizer);
  if (gameType === 'hitster-custom') return createHitsterCustomGame({ data, config }, organizer);
  let playlist = resolvePlaylist(data, { spotifyFirst: false });
  const limits = playlistLimitsFor(gameType, config);
  const count = effectiveCount(playlistCount(playlist), limits);
  playlist = capPlaylist(playlist, limits);
  const configErrors = definition.validate(config, { songCount: count });
  if (!configErrors.length && definition.validateSetup) configErrors.push(...definition.validateSetup(config, { songCount: count }));
  if (configErrors.length) fail(400, configErrors[0].message, { field: configErrors[0].field, errors: configErrors });
  playlist = normalizePlaylistNumbers(playlist);
  const display = normalizePlaylistDisplay(data.playlistDisplay, gameType);
  if (display.error) fail(400, display.error.message, { field: display.error.field });
  const playlistDisplay = display.value;
  if (definition.usesPlayers === false) return createDiscoveryGame({ gameType, config, playlist, playlistDisplay, count }, organizer);
  return createBingoGame({ data, gameType, config, playlist, playlistDisplay, count }, organizer);
}

// Llista pública de la playlist (QR de Descobriment o swipe del cartró de bingo): només número, títol i intèrpret.
function getSongs(game) {
  if (!game.playlistDisplay?.show) fail(404, 'Llista no disponible');
  const onlyDiscovered = Boolean(game.playlistDisplay.onlyDiscovered);
  const revealed = new Set((game.rounds || []).filter(round => round.revealed).map(round => Number(round.playlistNumber)));
  const songs = (game.playlist.songs || [])
    .filter(song => !onlyDiscovered || revealed.has(Number(song.number)))
    .map(song => ({ number: song.number, title: song.title, artist: song.artist }))
    .sort((a, b) => a.number - b.number);
  return { status: game.status, onlyDiscovered, songs };
}

async function closeGame(game, organizer) {
  if (game.status === 'playing') {
    try {
      await pauseSpotify(organizer.id);
    } catch (error) {
      gameLog(game).warn('game.spotify_pause_failed', { err: error });
    }
  }
  const songsDrawn = game.rounds.length;
  game.status = 'finished';
  game.paused = false;
  game.rounds = []; // els resultats de partides tancades no es guarden
  await saveGame(game);
  gameLog(game).info('game.closed', { source: sourceOf(organizer), songsDrawn, players: game.players.length });
  return publicGame(game);
}

async function prefetchLyricsFor(game, data, organizer) {
  if (lyricsMode(game) === 'off') return prefetchBatch(game);
  if (!game.playlist.songs?.length) {
    if (!game.playlist.spotifyUrl && !String(game.playlist.id || '').startsWith('spotify-'))
      return { mode: lyricsMode(game), done: 0, total: 0, found: 0, missing: 0, pending: 0, fetched: 0, tookMs: 0 };
    game.playlist = await loadSpotifyPlaylist(
      game.playlist.spotifyUrl || game.playlist.id.replace(/^spotify-/, ''),
      organizer.id,
      playlistLimitsFor(game.gameType, game.config)
    );
    if (game.gameType === 'discovery') game.playlist = limitDiscoveryPlaylist(game.playlist, game.config);
    game.maxSongs = game.playlist.songs.length;
    await saveGame(game);
  }
  return prefetchBatch(game, { offset: data.offset });
}

async function setLyricsOffset(game, data) {
  game.playback ||= startPlayback(null, Date.now());
  const hasAbsolute = data.offsetMs !== undefined && data.offsetMs !== null;
  const offsetMs = setOffset(game.playback, hasAbsolute ? data.offsetMs : (game.playback.offsetMs || 0) + (Number(data.deltaMs) || 0));
  await saveGame(game);
  return { offsetMs };
}

async function startGame(game, data, organizer) {
  assertNotKaraoke(game);
  assertAcceptsPlayers(game);
  if (game.status === 'playing') fail(409, 'La partida ja ha començat');
  const view = await familyHandlers(game).start(game, data, organizer);
  gameLog(game).info('game.started', { source: sourceOf(organizer), players: game.players.filter(player => player.card).length });
  return view;
}

async function joinGame(game, data) {
  assertAcceptsPlayers(game);
  const requestedName = String(data.name || '')
    .trim()
    .replace(/\s+/g, ' ');
  // Un rebuig es registra com a warn (sense el token) abans de llançar l'error de domini.
  const reject = (reason, status, message, extra) => {
    gameLog(game).warn('player.join_rejected', { reason, playerId: data.playerId || undefined, playerName: requestedName || undefined });
    fail(status, message, extra);
  };
  let isNew = false;
  let player =
    game.players.find(p => p.id === data.playerId) ||
    game.players[Number(String(data.playerId || '').replace(/^p/, '')) - 1] ||
    game.players.find(p => p.name.toLowerCase() === requestedName.toLowerCase());
  if (!player && requestedName && game.players.length < maxPlayersFor(game)) {
    if (game.players.some(p => p.name.toLowerCase() === requestedName.toLowerCase()))
      reject('name_taken', 409, 'Aquest nom ja està en ús. Tria’n un altre.');
    player = { id: crypto.randomUUID(), name: requestedName, connected: false, card: null };
    game.players.push(player);
    isNew = true;
  }
  if (!player && requestedName && game.status === 'playing') reject('game_full', 409, 'La partida és plena i no admet més jugadors');
  if (!player) reject('unknown_player', 400, 'Aquest jugador no forma part de la partida');
  const recoveryByName = game.status === 'playing' && !data.playerId && Boolean(requestedName);
  const wasPreconfigured = !player.joinTokenHash;
  let joinToken = String(data.joinToken || '');
  if (player.joinTokenHash) {
    if (recoveryByName) {
      joinToken = crypto.randomBytes(24).toString('hex');
      player.joinTokenHash = tokenHash(joinToken);
    } else if (!joinToken || player.joinTokenHash !== tokenHash(joinToken))
      reject(!data.playerId && !data.joinToken ? 'name_taken' : 'invalid_token', 401, 'Token de jugador invàlid', {
        code: 'participant_auth_required'
      });
  } else {
    joinToken = crypto.randomBytes(24).toString('hex');
    player.joinTokenHash = tokenHash(joinToken);
  }
  const cards = !isKaraoke(game);
  const legacyPreconfiguredPlayer = cards && wasPreconfigured && Boolean(data.playerId) && !requestedName;
  player.connected = true;
  player.connectedAt = Date.now();
  player.lastSeenAt = Date.now();
  if (legacyPreconfiguredPlayer && !player.card) {
    try {
      player.card = createCard(game, player.id);
      game.status = 'playing';
      logCardGenerated(game, player, 'start');
    } catch (error) {
      fail(400, error.message);
    }
  }
  if (cards && game.status === 'playing') {
    if (!player.card) {
      try {
        player.card = createCard(game, player.id);
        logCardGenerated(game, player, 'late_join');
      } catch (error) {
        fail(400, error.message);
      }
    } else syncDrawnMarks(game, player.card);
  }
  await saveGame(game);
  await touchParticipant(game.id, player.id, joinToken);
  gameLog(game).info(isNew || wasPreconfigured ? 'player.joined' : 'player.reconnected', {
    playerId: player.id,
    playerName: player.name,
    status: game.status
  });
  return {
    player: { id: player.id, name: player.name },
    joinToken,
    card: player.card,
    game: publicGame(game, 'player', { playerId: player.id })
  };
}

async function changePlaylist(game, data) {
  assertNotKaraoke(game);
  if (hasStarted(game)) fail(409, 'No pots canviar la playlist quan la partida ja ha començat');
  const playlist = normalizePlaylistNumbers(
    capPlaylist(resolvePlaylist(data, { spotifyFirst: true }), playlistLimitsFor(game.gameType, game.config))
  );
  game.playlist = playlist;
  game.maxSongs = playlist.songs.length;
  await saveGame(game);
  gameLog(game).info('game.playlist_changed', { playlistId: playlist.id, songCount: playlist.songs.length });
  return publicGame(game);
}

async function assertParticipant(game, data) {
  if (!(await touchParticipant(game.id, data.playerId, data.joinToken)))
    fail(401, 'Token de jugador invàlid', { code: 'participant_auth_required' });
}

async function heartbeat(game, data) {
  assertAcceptsPlayers(game);
  await assertParticipant(game, data);
  return { ok: true, at: Date.now() };
}

async function markCell(game, data) {
  assertNotKaraoke(game);
  assertAcceptsPlayers(game);
  await assertParticipant(game, data);
  const player = game.players.find(item => item.id === data.playerId);
  return familyHandlers(game).markCell(game, data, player);
}

async function pauseGame(game, organizer) {
  noteFallback(game, await pauseSpotify(organizer.id, game.deviceId));
  const current = currentRound(game);
  if (familyHandlers(game)?.timerRuns(game)) pauseRoundTimer(current);
  game.paused = true;
  pausePlayback(game.playback);
  await saveGame(game);
  gameLog(game).info('game.paused', { source: sourceOf(organizer) });
  return publicGame(game);
}
async function resumeGame(game, organizer) {
  noteFallback(game, await resumeSpotify(organizer.id, game.deviceId));
  resumeRoundTimer(currentRound(game));
  game.paused = false;
  resumePlayback(game.playback);
  await saveGame(game);
  gameLog(game).info('game.resumed', { source: sourceOf(organizer) });
  return publicGame(game);
}

// Tria (o esborra, amb null) el dispositiu de Spotify de la partida; ha d'existir i no ser restringit.
async function setDevice(game, data, organizer) {
  const deviceId = data.deviceId ? String(data.deviceId) : null;
  if (deviceId) {
    const device = (await listSpotifyDevices(organizer.id)).find(item => item.id === deviceId);
    if (!device || device.isRestricted) fail(400, 'Aquest dispositiu no està disponible a Spotify');
  }
  game.deviceId = deviceId;
  game.playbackWarning = null;
  await saveGame(game);
  gameLog(game).info('game.device_changed', { deviceId, source: sourceOf(organizer) });
  return publicGame(game);
}

async function revealSong(game, organizer) {
  assertNotKaraoke(game);
  const round = currentRound(game);
  if (!round) fail(400, 'Encara no hi ha cap cançó per revelar');
  game.revealed = true;
  round.revealed = true;
  await saveGame(game);
  gameLog(game).info('song.revealed', {
    number: round.number,
    playlistNumber: round.playlistNumber,
    title: round.song.title,
    source: sourceOf(organizer)
  });
  return publicGame(game);
}

async function drawSong(game, organizer) {
  assertNotKaraoke(game);
  if (game.gameType === 'discovery' && game.config?.songLimitEnabled === true && game.rounds.length >= game.config.songLimit)
    fail(400, 'Ja s’ha assolit el límit de cançons configurat');
  if (game.rounds.length >= game.maxSongs) fail(400, 'Ja s’han extret totes les cançons configurades');
  const remaining = game.playlist.songs.filter(
    song => !game.rounds.some(r => r.song.title === song.title && r.song.artist === song.artist)
  );
  const selected = remaining[Math.floor(Math.random() * remaining.length)];
  // La lletra es busca en paral·lel a la reproducció; no la retarda i, si falla, la jugada continua.
  const lyricsTask = lyricsMode(game) === 'off' ? null : ensureLyrics(selected);
  let playback;
  try {
    playback = await playSpotifySong(game, selected, organizer.id);
  } catch (error) {
    gameLog(game).warn('song.play_failed', {
      playlistNumber: selected.number,
      title: selected.title,
      reason: error.message,
      code: error.code
    });
    throw error;
  }
  noteFallback(game, playback);
  game.paused = false;
  game.revealed = false;
  game.playback = startPlayback(null, Date.now()); // cada cançó comença amb la sincronització a zero
  startRound(game, {
    playlistNumber: selected.number,
    song: {
      spotifyId: selected.spotifyId,
      title: selected.title,
      artist: selected.artist,
      year: playback.year || selected.year || null,
      cover: playback.image,
      uri: playback.uri,
      durationMs: playback.durationMs || selected.durationMs || null
    }
  });
  if (lyricsTask) await Promise.race([lyricsTask, new Promise(resolve => setTimeout(resolve, LYRICS_DRAW_WAIT_MS))]);
  await saveGame(game);
  gameLog(game).info('song.drawn', {
    number: game.rounds.length,
    playlistNumber: selected.number,
    title: selected.title,
    source: sourceOf(organizer)
  });
  return publicGame(game);
}

module.exports = {
  ...core,
  GameError,
  getGameView,
  getLyrics,
  getSongs,
  createGame,
  closeGame,
  prefetchLyricsFor,
  setLyricsOffset,
  startGame,
  joinGame,
  changePlaylist,
  heartbeat,
  markCell,
  pauseGame,
  resumeGame,
  revealSong,
  drawSong,
  setDevice,
  startHitsterRound,
  answerHitster,
  resolveHitsterAnswer,
  confirmHitsterRound,
  revealHitsterRound,
  setHitsterCorrectColor,
  editHitsterCustomData,
  confirmHitsterCustomData,
  touchParticipant,
  hitsterMusicQuestion,
  hitsterMusicExpected,
  hitsterMusicAnswerCorrect
};
