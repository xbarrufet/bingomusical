// Regles de joc compartides entre versions: sense HTTP, sense auth i sense saber on es persisteix res
// (només es crida a repositories). Els errors de domini es llancen com a GameError.
const crypto = require('crypto');
const { saveGame, touchParticipant, tokenHash } = require('../db/repositories');
const hitsterCatalog = require('../db/hitster-soundtracks');
const { getCarreraState, compareAndSwapCarreraState } = require('../db/carrera-state');
const { publishCarreraChange } = require('./carrera-realtime');
const { initialCarreraState, activeElapsedMs, startCarreraRound, enqueueBuzz, adjudicate } = require('./carrera-rules');
const { allPlaylists } = require('./playlist-service');
const core = require('../game');
const { publicGame, createCard, syncDrawnMarks } = core;
const { loadSpotifyPlaylist, playSpotifySong, pauseSpotify, resumeSpotify, listSpotifyDevices } = require('./spotify-service');
const { ensureLyrics, lyricsMode, lyricsPayload, prefetchBatch } = require('../lyrics/lyrics');
const { startPlayback, pausePlayback, resumePlayback, setOffset } = require('../lyrics/playback');
const { currentRound, hitsterOf, isRevealed, pauseRoundTimer, resumeRoundTimer, startRound } = require('../rounds');
const { familyOf, getGame, maxPlayersFor, normalizePlaylistDisplay, playlistLimitsFor } = require('../games-catalog');
const { GameError, fail } = require('./errors');
const { gameLog, sourceOf, logCardGenerated } = require('./game-log');
const {
  assertAcceptsPlayers,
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
const { hitsterHitsAnswerCorrect, hitsterHitsExpected, hitsterHitsQuestion } = require('./hitster/questions');
const { posterUrl } = require('./tmdb-service');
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
const { createHitsterHitsGame, createHitsterGame, markHitsterCell, setHitsterCorrectColor, startHitsterGame } = require('./hitster/game');
const { editHitsterHitsData, confirmHitsterHitsData } = require('./hitster/hits-review');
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
    timerRuns: game => currentRound(game)?.status === 'answering'
  },
  carrera: {
    start: startCarreraGame,
    markCell: async () => fail(400, 'Carrera no té cartrons'),
    tick: async () => false,
    timerRuns: () => false
  }
};
const familyHandlers = game => FAMILIES[familyOf(game)];

async function getGameView(game, audience, options = {}) {
  if (audience === 'screen') await syncPlayback(game);
  if (await familyHandlers(game)?.tick(game)) await saveGame(game);
  let carrera = null;
  if (game.gameType === 'carrera') {
    const stored = await getCarreraState(game.id);
    carrera = stored?.state || initialCarreraState();
    if (game.status === 'finished' && !game.finalResults?.players?.length) {
      const recovered = finalResultsFor(game, carrera);
      if (recovered.players.length) {
        game.finalResults = recovered;
        await saveGame(game);
      }
    }
  }
  if (game.status === 'finished' && game.gameType !== 'carrera' && game.gameType !== 'discovery' && !game.finalResults?.players?.length) {
    const recovered = finalResultsFor(game);
    if (recovered.players.length) {
      game.finalResults = recovered;
      await saveGame(game);
    }
  }
  const view = publicGame(game, audience, options);
  if (game.gameType === 'carrera') {
    view.carrera = publicCarreraState(game, carrera, audience);
    view.paused = ['answering', 'won', 'paused'].includes(carrera.status);
  }
  return view;
}

function publicCarreraState(game, state, audience) {
  const activeMs = activeElapsedMs(state);
  return {
    round: state.round,
    status: state.status,
    playlistNumber: state.playlistNumber,
    elapsedMs: activeMs,
    currentPlayerId: state.currentPlayerId,
    queue: (state.queue || []).map(({ playerId, playerName, queuedAt, elapsedMs }) => ({
      playerId,
      playerName,
      queuedAt,
      ...(audience === 'admin' ? { elapsedMs } : {})
    })),
    excludedPlayerIds: state.excludedPlayerIds || [],
    scores: state.scores || {},
    version: state.version || 0,
    changedAt: state.changedAt || null,
    ...(state.playbackError ? { playbackError: state.playbackError } : {}),
    ...(audience === 'admin' ? { song: currentRound(game)?.song || null } : {})
  };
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
  const definition = getGame(gameType);
  if (!definition) fail(400, `Joc desconegut: ${gameType}`);
  if (!definition.available) fail(400, `El joc ${definition.name} encara no està disponible`, { field: 'gameType' });
  const configInput = gameType === 'discovery' ? { ...definition.defaults(), ...(data.config || {}) } : data.config;
  const config = definition.normalizeConfig(configInput);
  if (gameType === 'hitster-bso') return createHitsterGame({ data, config, gameType }, organizer);
  if (gameType === 'hitster-hits') return createHitsterHitsGame({ data, config }, organizer);
  if (gameType === 'carrera' && config.carreraMode === 'bso') return createCarreraBsoGame(data, config, organizer);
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

async function createCarreraBsoGame(data, config, organizer) {
  const entries = await hitsterCatalog.list({ active: true });
  if (!entries.length) fail(400, 'El catàleg BSO no té cap entrada activa');
  const configErrors = getGame('carrera').validate(config, { songCount: entries.length });
  if (configErrors.length) fail(400, configErrors[0].message, { field: configErrors[0].field, errors: configErrors });
  const songs = entries.map((entry, index) => ({
    number: index + 1,
    spotifyId: entry.spotifyId,
    title: entry.trackTitle,
    artist: entry.albumTitle || 'Banda sonora',
    year: entry.releaseYear || null,
    soundtrack: entry
  }));
  const id = core.newGameId();
  const game = {
    id,
    groupId: id,
    hostId: organizer.testBypass ? null : organizer.id,
    gameType: 'carrera',
    config,
    playlist: { id: 'hitster-catalog', name: 'Catàleg BSO', description: 'Pel·lícules i sèries', songCount: songs.length, songs },
    cardFields: ['number', 'title', 'artist'],
    maxSongs: songs.length,
    playlistDisplay: { show: false, onlyDiscovered: false },
    status: 'lobby',
    rounds: [],
    paused: false,
    createdAt: Date.now(),
    players: (Array.isArray(data.players) ? data.players : []).map(name => ({
      id: crypto.randomUUID(),
      name: String(name).trim(),
      connected: false,
      card: null
    }))
  };
  await saveGame(game);
  gameLog(game).info('game.created', { gameType: 'carrera', mode: 'bso', source: sourceOf(organizer), songCount: songs.length });
  return publicGame(game);
}

// Llista pública de la playlist (QR de Descobriment o swipe del cartró de bingo): només número, títol i intèrpret.
function getSongs(game) {
  if (!game.playlistDisplay?.show) fail(404, 'Llista no disponible');
  const onlyDiscovered = Boolean(game.playlistDisplay.onlyDiscovered);
  const revealed = new Set((game.rounds || []).filter(isRevealed).map(round => Number(round.playlistNumber)));
  const songs = (game.playlist.songs || [])
    .filter(song => !onlyDiscovered || revealed.has(Number(song.number)))
    .map(song => ({ number: song.number, title: song.title, artist: song.artist }))
    .sort((a, b) => a.number - b.number);
  return { status: game.status, onlyDiscovered, songs };
}

function finalResultsFor(game, carreraState = null, winnerPlayerId = null) {
  if (game.gameType === 'discovery')
    return { gameType: game.gameType, players: game.players.map(player => ({ playerId: player.id, name: player.name })) };

  const playersById = new Map(game.players.map(player => [player.id, { playerId: player.id, name: player.name }]));
  const scores = new Map(game.players.map(player => [player.id, 0]));
  if (game.gameType === 'carrera') {
    for (const [playerId, name] of Object.entries(carreraState?.playerNames || {})) {
      if (!playersById.has(playerId)) playersById.set(playerId, { playerId, name });
    }
    for (const [playerId, score] of Object.entries(carreraState?.scores || {})) {
      if (!playersById.has(playerId))
        playersById.set(playerId, { playerId, name: carreraState?.playerNames?.[playerId] || `Jugador-${playersById.size + 1}` });
      scores.set(playerId, Number(score) || 0);
    }
    for (const playerId of playersById.keys()) scores.set(playerId, Number(carreraState?.scores?.[playerId]) || 0);
  } else if (familyOf(game) === 'hitster') {
    const answersFound = new Set();
    for (const round of game.rounds || []) {
      for (const answer of hitsterOf(round)?.answers || []) {
        const correct = answer.validatedCorrect ?? answer.correct;
        if (correct === true) {
          scores.set(answer.playerId, (scores.get(answer.playerId) || 0) + 1);
          answersFound.add(answer.playerId);
        }
      }
    }
    for (const player of game.players) {
      if (!answersFound.has(player.id)) scores.set(player.id, (game.hitster?.correctColors?.[player.id] || []).length);
    }
  } else {
    const drawn = new Set((game.rounds || []).map(round => String(round.playlistNumber ?? round.number ?? '')));
    for (const player of game.players) {
      const cells = player.card?.cells || [];
      const count = drawn.size
        ? cells.filter(cell => !cell.empty && drawn.has(String(cell.number))).length
        : cells.filter(cell => !cell.empty && cell.marked).length;
      scores.set(player.id, count);
    }
  }

  const players = [...playersById.values()]
    .map(player => ({ ...player, score: scores.get(player.playerId) || 0 }))
    .sort(
      (a, b) =>
        Number(b.playerId === winnerPlayerId) - Number(a.playerId === winnerPlayerId) || b.score - a.score || a.name.localeCompare(b.name)
    );
  const highScore = players[0]?.score;
  const winners = winnerPlayerId
    ? [winnerPlayerId]
    : highScore === undefined
      ? []
      : players.filter(player => player.score === highScore).map(player => player.playerId);
  return { gameType: game.gameType || 'bingo', players, winners };
}

async function closeGame(game, organizer, carreraState = null, winnerPlayerId = null) {
  if (game.status === 'finished') return publicGame(game);
  const requiresWinner = game.gameType !== 'discovery' && (familyOf(game) === 'bingo' || familyOf(game) === 'hitster');
  if (requiresWinner && !game.players.some(player => player.id === winnerPlayerId))
    fail(400, 'Selecciona un jugador guanyador de la partida', { field: 'winnerPlayerId' });
  if (game.status === 'playing') {
    try {
      await pauseSpotify(organizer.id);
    } catch (error) {
      gameLog(game).warn('game.spotify_pause_failed', { err: error });
    }
  }
  if (game.gameType === 'carrera' && !carreraState) carreraState = (await getCarreraState(game.id))?.state || initialCarreraState();
  const songsDrawn = game.rounds.length;
  game.finalResults = finalResultsFor(game, carreraState, winnerPlayerId);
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
  assertAcceptsPlayers(game);
  if (game.status === 'playing') fail(409, 'La partida ja ha començat');
  const view = await familyHandlers(game).start(game, data, organizer);
  gameLog(game).info('game.started', { source: sourceOf(organizer), players: game.players.filter(player => player.card).length });
  return view;
}

async function updateCarreraState(gameId, transition) {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const stored = await getCarreraState(gameId);
    if (!stored) fail(409, 'La ronda de Carrera encara no està inicialitzada');
    const result = transition(stored.state);
    if (!result.accepted) fail(409, 'L’acció ja no és vàlida per a aquesta ronda', { code: result.reason || 'carrera_state_changed' });
    const next = { ...result.state, version: stored.version + 1, changedAt: Date.now() };
    if (await compareAndSwapCarreraState(gameId, stored.version, next)) return { ...result, state: next, version: stored.version + 1 };
  }
  fail(409, 'La ronda ha canviat massa ràpid. Torna-ho a provar.', { code: 'carrera_contention' });
}

async function emitCarreraChange(game, version) {
  try {
    await publishCarreraChange(game.id, version);
  } catch (error) {
    gameLog(game).warn('carrera.realtime_publish_failed', { err: error, version });
  }
}

async function startCarreraGame(game, _data, organizer) {
  const connectedPlayers = game.players.filter(player => player.connected || (player.lastSeenAt && Date.now() - player.lastSeenAt < 30000));
  if (!connectedPlayers.length) fail(400, 'Encara no hi ha cap jugador connectat');
  if (game.config?.carreraMode === 'bso' || game.playlist?.id === 'hitster-catalog') {
    const entries = await hitsterCatalog.list({ active: true });
    if (!entries.length) fail(400, 'El catàleg BSO no té cap entrada activa');
    game.playlist = {
      id: 'hitster-catalog',
      name: 'Catàleg BSO',
      description: 'Pel·lícules i sèries',
      songCount: entries.length,
      songs: entries.map((entry, index) => ({
        number: index + 1,
        spotifyId: entry.spotifyId,
        title: entry.trackTitle,
        artist: entry.albumTitle || 'Banda sonora',
        year: entry.releaseYear || null,
        soundtrack: entry
      }))
    };
    game.maxSongs = game.playlist.songs.length;
    await saveGame(game);
  } else if (!game.playlist.songs?.length) {
    game.playlist = await loadSpotifyPlaylist(
      game.playlist.spotifyUrl || game.playlist.id.replace(/^spotify-/, ''),
      organizer.id,
      playlistLimitsFor(game.gameType, game.config)
    );
    game.playlist = normalizePlaylistNumbers(game.playlist);
    game.maxSongs = game.playlist.songs.length;
    await saveGame(game);
  }
  game.status = 'playing';
  await saveGame(game);
  try {
    const stored = await getCarreraState(game.id);
    if (!stored) {
      const starting = { ...initialCarreraState(), status: 'starting' };
      if (!(await compareAndSwapCarreraState(game.id, -1, starting))) fail(409, 'La partida Carrera ja s’ha iniciat');
    } else {
      const reserved = await updateCarreraState(game.id, state =>
        state.status === 'waiting'
          ? { accepted: true, state: { ...state, status: 'starting' } }
          : { accepted: false, reason: 'round_not_ready' }
      );
      if (!reserved.accepted) fail(409, 'La partida Carrera ja s’ha iniciat');
    }
    await drawSong(game, organizer);
    const song = currentRound(game)?.song;
    const started = await updateCarreraState(game.id, state =>
      state.status === 'starting'
        ? { accepted: true, state: startCarreraRound(state, song, Date.now()) }
        : { accepted: false, reason: 'round_not_ready' }
    );
    await emitCarreraChange(game, started.version);
    return await getGameView(game, 'admin');
  } catch (error) {
    await updateCarreraState(game.id, state => ({
      accepted: state.status === 'starting',
      reason: 'round_not_ready',
      state: { ...state, status: 'waiting' }
    })).catch(() => {});
    game.status = 'lobby';
    await saveGame(game);
    throw error;
  }
}

async function pauseCarreraGame(game, organizer) {
  if (game.gameType !== 'carrera') fail(400, 'Aquesta acció només està disponible a Carrera');
  const result = await updateCarreraState(game.id, state =>
    state.status === 'playing'
      ? { accepted: true, state: { ...state, status: 'paused', elapsedMs: activeElapsedMs(state), playStartedAt: null } }
      : { accepted: false, reason: 'round_not_playing' }
  );
  try {
    await pauseSpotify(game.hostId, game.deviceId);
  } catch (error) {
    gameLog(game).warn('carrera.spotify_pause_failed', { err: error });
    throw new GameError(502, 'No s’ha pogut pausar Spotify. Revisa la reproducció abans de continuar.', { code: 'carrera_pause_failed' });
  }
  game.paused = true;
  if (game.playback) {
    pausePlayback(game.playback, Date.now());
    await saveGame(game);
  }
  await emitCarreraChange(game, result.version);
  return getGameView(game, 'admin');
}

async function resumeCarreraGame(game, organizer) {
  if (game.gameType !== 'carrera') fail(400, 'Aquesta acció només està disponible a Carrera');
  const result = await updateCarreraState(game.id, state =>
    state.status === 'paused'
      ? { accepted: true, state: { ...state, status: 'playing', playStartedAt: Date.now() } }
      : { accepted: false, reason: 'round_not_paused' }
  );
  try {
    await resumeSpotify(organizer.id, game.deviceId);
  } catch (error) {
    gameLog(game).warn('carrera.spotify_resume_failed', { err: error });
    throw new GameError(502, 'No s’ha pogut reprendre Spotify. Revisa la reproducció abans de continuar.', {
      code: 'carrera_resume_failed'
    });
  }
  game.paused = false;
  if (game.playback) {
    resumePlayback(game.playback, Date.now());
    await saveGame(game);
  }
  await emitCarreraChange(game, result.version);
  return getGameView(game, 'admin');
}

async function startNextCarreraSong(game, organizer) {
  if (game.status === 'finished') fail(409, 'La cursa ha arribat al límit configurat');
  await updateCarreraState(game.id, state => {
    if (!['waiting', 'won', 'playing', 'paused', 'answering'].includes(state.status)) return { accepted: false, reason: 'round_not_ready' };
    return { accepted: true, state: { ...state, status: 'starting', currentPlayerId: null, queue: [] } };
  });
  try {
    await drawSong(game, organizer);
    const song = currentRound(game)?.song;
    const started = await updateCarreraState(game.id, state => {
      if (state.status !== 'starting') return { accepted: false, reason: 'round_not_ready' };
      return { accepted: true, state: startCarreraRound(state, song, Date.now()) };
    });
    await emitCarreraChange(game, started.version);
    return await getGameView(game, 'admin');
  } catch (error) {
    await updateCarreraState(game.id, state => ({
      accepted: state.status === 'starting',
      reason: 'round_not_ready',
      state: { ...state, status: 'won' }
    })).catch(() => {});
    throw error;
  }
}

async function buzzCarrera(game, data) {
  if (game.gameType !== 'carrera') fail(400, 'Aquesta acció només està disponible a Carrera');
  await assertParticipant(game, data);
  const player = game.players.find(item => item.id === data.playerId);
  const result = await updateCarreraState(game.id, state => {
    const queued = enqueueBuzz(state, player, Date.now());
    return queued.accepted ? { ...queued, accepted: true } : { accepted: false, reason: queued.reason };
  });
  if (result.pause) {
    try {
      await pauseSpotify(game.hostId, game.deviceId);
    } catch (error) {
      gameLog(game).warn('carrera.spotify_pause_failed', { playerId: player.id, err: error });
      throw new GameError(
        502,
        'No s’ha pogut pausar Spotify. La resposta ha quedat registrada; revisa la reproducció abans de continuar.',
        { code: 'carrera_pause_failed' }
      );
    }
  }
  if (result.pause && game.playback) {
    pausePlayback(game.playback, Date.now());
    await saveGame(game);
  }
  await emitCarreraChange(game, result.version);
  return getGameView(game, 'player', { playerId: player.id });
}

async function resolveCarreraAnswer(game, data, organizer) {
  if (game.gameType !== 'carrera') fail(400, 'Aquesta acció només està disponible a Carrera');
  const result = await updateCarreraState(game.id, state => adjudicate(state, data.correct === true, Date.now()));
  if (result.state.status === 'won') {
    const round = currentRound(game);
    if (round) {
      round.status = 'revealed';
      await saveGame(game);
    }
  }
  const reachedRoundLimit = game.config?.limitMode === 'rounds' && result.state.round >= game.config.limit;
  const reachedPointsLimit =
    game.config?.limitMode === 'points' && Math.max(0, ...Object.values(result.state.scores || {}).map(Number)) >= game.config.limit;
  if ((reachedRoundLimit && (result.state.status === 'won' || result.resume)) || reachedPointsLimit)
    await closeGame(game, organizer, result.state);
  const shouldResume = game.status !== 'finished' && (result.resume || result.state.status === 'won');
  if (shouldResume) {
    try {
      await resumeSpotify(organizer.id, game.deviceId);
    } catch (error) {
      gameLog(game).warn('carrera.spotify_resume_failed', { err: error });
      throw new GameError(502, 'No s’ha pogut reprendre Spotify. Revisa la reproducció abans de continuar.', {
        code: 'carrera_resume_failed'
      });
    }
    if (game.playback) {
      resumePlayback(game.playback, Date.now());
      await saveGame(game);
    }
  }
  await emitCarreraChange(game, result.version);
  return getGameView(game, 'admin');
}

async function nextCarreraSong(game, organizer) {
  if (game.gameType !== 'carrera') fail(400, 'Aquesta acció només està disponible a Carrera');
  return startNextCarreraSong(game, organizer);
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
  const legacyPreconfiguredPlayer = wasPreconfigured && Boolean(data.playerId) && !requestedName;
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
  if (game.status === 'playing' && game.gameType !== 'carrera') {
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
    game: await getGameView(game, 'player', { playerId: player.id })
  };
}

async function changePlaylist(game, data) {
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
  assertAcceptsPlayers(game);
  await assertParticipant(game, data);
  const player = game.players.find(item => item.id === data.playerId);
  return familyHandlers(game).markCell(game, data, player);
}

async function pauseGame(game, organizer) {
  if (game.gameType === 'carrera') return pauseCarreraGame(game, organizer);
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
  if (game.gameType === 'carrera') return resumeCarreraGame(game, organizer);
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
  if (game.gameType === 'carrera') return revealCarreraSong(game, organizer);
  const round = currentRound(game);
  if (!round) fail(400, 'Encara no hi ha cap cançó per revelar');
  round.status = 'revealed';
  await saveGame(game);
  gameLog(game).info('song.revealed', {
    number: round.number,
    playlistNumber: round.playlistNumber,
    title: round.song.title,
    source: sourceOf(organizer)
  });
  return publicGame(game);
}

async function revealCarreraSong(game, organizer) {
  const round = currentRound(game);
  if (!round) fail(400, 'Encara no hi ha cap cançó per revelar');
  if (round.status === 'revealed') return getGameView(game, 'admin');
  const result = await updateCarreraState(game.id, state =>
    ['playing', 'paused', 'answering', 'won'].includes(state.status)
      ? { accepted: true, state: { ...state, status: 'won', playStartedAt: null, currentPlayerId: null, queue: [] } }
      : { accepted: false, reason: 'round_not_ready' }
  );
  round.status = 'revealed';
  await saveGame(game);
  await emitCarreraChange(game, result.version);
  gameLog(game).info('song.revealed', {
    number: round.number,
    playlistNumber: round.playlistNumber,
    title: round.song.title,
    source: sourceOf(organizer)
  });
  return getGameView(game, 'admin');
}

async function drawSong(game, organizer) {
  if (game.gameType === 'discovery' && game.config?.songLimitEnabled === true && game.rounds.length >= game.config.songLimit)
    fail(400, 'Ja s’ha assolit el límit de cançons configurat');
  if (game.rounds.length >= game.maxSongs) fail(400, 'Ja s’han extret totes les cançons configurades');
  const remaining = (game.playlist?.songs || []).filter(
    song => !game.rounds.some(r => r.song.title === song.title && r.song.artist === song.artist)
  );
  if (!remaining.length) fail(400, 'No queden cançons disponibles a la playlist');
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
  if (selected.soundtrack) {
    currentRound(game).carreraSolution = {
      mediaType: selected.soundtrack.mediaType,
      title: selected.soundtrack.localizedTitle || selected.soundtrack.title,
      releaseYear: selected.soundtrack.releaseYear || null,
      posterUrl: posterUrl(selected.soundtrack.posterPath),
      directors: selected.soundtrack.directors || [],
      cast: selected.soundtrack.cast || []
    };
  }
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
  finalResultsFor,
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
  buzzCarrera,
  resolveCarreraAnswer,
  nextCarreraSong,
  setDevice,
  startHitsterRound,
  answerHitster,
  resolveHitsterAnswer,
  confirmHitsterRound,
  revealHitsterRound,
  setHitsterCorrectColor,
  editHitsterHitsData,
  confirmHitsterHitsData,
  touchParticipant,
  hitsterHitsQuestion,
  hitsterHitsExpected,
  hitsterHitsAnswerCorrect
};
