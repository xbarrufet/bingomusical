// Regles de joc compartides entre versions: sense HTTP, sense auth i sense saber on es persisteix res
// (només es crida a repositories). Els errors de domini es llancen com a GameError.
const crypto = require('crypto');
const { saveGame, savePlayback, touchParticipant, tokenHash } = require('../db/repositories');
const { allPlaylists } = require('./playlist-service');
const core = require('../game');
const { publicGame, createCard, syncDrawnMarks } = core;
const {
  loadSpotifyPlaylist,
  playSpotifySong,
  pauseSpotify,
  resumeSpotify,
  spotifyPlaybackProgress,
  listSpotifyDevices,
  getSpotifyTrack
} = require('./spotify-service');
const DEVICE_FALLBACK_WARNING = 'El dispositiu triat no està disponible: sona al dispositiu actiu de Spotify.';
// Avís transitori (no es desa): només indica si l'última ordre de reproducció ha caigut al dispositiu actiu.
const noteFallback = (game, result) => {
  game.playbackWarning = result?.deviceFallback ? DEVICE_FALLBACK_WARNING : null;
};
const { sampleSongs } = require('../spotify/client');
const { ensureLyrics, lyricsMode, lyricsPayload, prefetchBatch } = require('../lyrics/lyrics');
const { startPlayback, pausePlayback, resumePlayback, setOffset, applyProgress } = require('../lyrics/playback');
const { getGame, usesPlayers, normalizePlaylistDisplay, isKaraoke, playlistLimitsFor } = require('../games-catalog');
const { HITSTER_COLORS } = require('../games-catalog');
const hitsterCatalog = require('../db/hitster-soundtracks');
const hitsterMusicCatalog = require('../db/hitster-music');
const musicbrainz = require('./musicbrainz-service');

const PLAYBACK_SYNC_INTERVAL_MS = 12000;
const LYRICS_DRAW_WAIT_MS = 2500;
const lastPlaybackSync = new Map();
const hitsterPrepareLocks = new Set();

class GameError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}
const fail = (status, message, extra) => {
  throw new GameError(status, message, extra);
};

// Corregeix el rellotge de la cançó amb la posició real de Spotify (com a molt un cop cada 12 s per partida).
async function syncPlayback(game) {
  const last = game.drawn.at(-1);
  if (
    game.status !== 'playing' ||
    game.paused ||
    !last?.spotifyUri ||
    !game.playback ||
    game.playback.pausedAt ||
    !game.hostId ||
    lyricsMode(game) === 'off'
  )
    return;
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

// Playlist de Spotify sense cançons: es carregaran en iniciar la partida.
function spotifyPlaylistStub(data) {
  const id = String(data.playlistId);
  return {
    id,
    file: null,
    name: String(data.playlistName || 'Playlist de Spotify'),
    description: String(data.playlistDescription || 'Playlist de Spotify'),
    spotifyUrl: String(data.spotifyUrl || `https://open.spotify.com/playlist/${id.replace(/^spotify-/, '')}`),
    songCount: Number(data.songCount || 0),
    songs: []
  };
}
const isSpotifyId = data => String(data.playlistId || '').startsWith('spotify-');
function playlistCount(playlist) {
  return playlist.songs.length || Number(playlist.songCount || 0);
}
// Cançons efectives d'una playlist per al joc: com a molt el màxim del rang.
const effectiveCount = (count, limits) => (limits ? Math.min(count, limits.max) : count);
// Si la playlist ja té cançons i en té més que el màxim, en tria el màxim a l'atzar (una sola vegada; es desa amb la partida).
function capPlaylist(playlist, limits) {
  if (!limits || !playlist.songs?.length) return playlist;
  const songs = sampleSongs(playlist.songs, limits.max);
  return songs === playlist.songs ? playlist : { ...playlist, songCount: songs.length, songs };
}
// `limits` és el rang del joc ({ min, max }) o null si no en té: aleshores només cal almenys una cançó.
// El mínim rebutja; el màxim no: el joc en retalla a l'atzar (vegeu `capPlaylist`).
function assertPlaylistSize(count, limits) {
  if (!limits) {
    if (count < 1) fail(400, 'La playlist no té cap cançó');
    return;
  }
  if (count < limits.min) fail(400, `La playlist ha de tenir entre ${limits.min} i ${limits.max} cançons`);
}
// Karaoke no té cartrons, playlist ni extraccions: les accions de joc es rebutgen.
const assertNotKaraoke = game => {
  if (isKaraoke(game)) fail(400, 'Aquesta acció no està disponible en una sessió de Karaoke', { code: 'karaoke_not_supported' });
};
const assertAcceptsPlayers = game => {
  if (!usesPlayers(game)) fail(400, 'Aquesta partida no admet jugadors');
};
const hasStarted = game => game.drawn.length || game.players.some(player => player.card);
const isHitster = game => ['hitster-bso', 'hitster-music', 'hitster-custom'].includes(game?.gameType);
const isHitsterMusic = game => game?.gameType === 'hitster-music';
const isHitsterCustom = game => game?.gameType === 'hitster-custom';

function hitsterQuestion(color, entry) {
  if (entry && entry.difficulty === 'expert') return hitsterExpertQuestion(color);
  const year = Number(entry.releaseYear);
  if (color === 'green') return { type: 'media_type', text: 'És una sèrie o una pel·lícula?', options: ['series', 'movie'] };
  if (color === 'pink') return { type: 'before_after_2000', text: 'És d’abans o després de l’any 2000?', options: ['before', 'after'] };
  if (color === 'purple')
    return { type: 'decade', text: 'De quina dècada és?', options: Array.from({ length: 11 }, (_, index) => 1930 + index * 10) };
  if (color === 'yellow') return { type: 'title', text: 'Quin és el títol de la pel·lícula o sèrie?' };
  return { type: 'actor_character', text: 'Digues un actor o un personatge' };
}
function hitsterExpertQuestion(color) {
  if (color === 'green') return { type: 'director', text: 'Nom del director?' };
  if (color === 'pink') return { type: 'release_year', text: "Any de l'estrena?" };
  if (color === 'purple') return { type: 'actor', text: "Nom d'un actor" };
  if (color === 'yellow') return { type: 'title', text: 'Quin és el títol de la pel·lícula o sèrie?' };
  return { type: 'decade', text: 'De quina dècada és?', options: Array.from({ length: 11 }, (_, index) => 1930 + index * 10) };
}
function hitsterSong(entry) {
  return {
    title: entry.trackTitle,
    artist: entry.albumTitle || 'Banda sonora',
    year: entry.releaseYear || null,
    spotifyId: entry.spotifyId,
    uri: `spotify:track:${entry.spotifyId}`
  };
}
function hitsterMusicQuestion(color, entry, difficulty) {
  if (difficulty === 'expert') {
    if (color === 'green') return { type: 'title', text: 'Quin és el títol exacte de la cançó?' };
    if (color === 'pink') return { type: 'release_year', text: 'Quin és l’any exacte de publicació?' };
    if (color === 'yellow') return { type: 'artist', text: 'Quin és l’artista o la banda?' };
    if (color === 'purple')
      return { type: 'decade', text: 'De quina dècada és?', options: Array.from({ length: 11 }, (_, index) => 1930 + index * 10) };
    return { type: 'release_year_margin', text: 'Quin any és? (marge de ±3 anys)' };
  }
  if (color === 'green') return { type: 'artist_type', text: 'És una persona sola o un grup?', options: ['artista', 'grupo'] };
  if (color === 'pink') return { type: 'before_after_2000', text: 'És d’abans o a partir de l’any 2000?', options: ['before', 'after'] };
  if (color === 'yellow') return { type: 'release_year_margin', text: 'Quin any és? (marge de ±4 anys)' };
  if (color === 'purple')
    return { type: 'decade', text: 'De quina dècada és?', options: Array.from({ length: 11 }, (_, index) => 1930 + index * 10) };
  return { type: 'release_year_margin', text: 'Quin any és? (marge de ±2 anys)' };
}
function hitsterMusicExpected(round) {
  const entry = round.soundtrack;
  const year = Number(entry.releaseYear);
  if (round.difficulty === 'expert') {
    if (round.color === 'green') return entry.trackTitle;
    if (round.color === 'pink') return year;
    if (round.color === 'yellow') return entry.artistName;
    if (round.color === 'purple') return Math.floor(year / 10) * 10;
    return year;
  }
  if (round.color === 'green') return entry.artistType;
  if (round.color === 'pink') return year < 2000 ? 'before' : 'after';
  if (round.color === 'purple') return Math.floor(year / 10) * 10;
  return year;
}
function hitsterMusicAnswerCorrect(round, value) {
  const expected = hitsterMusicExpected(round);
  const raw = String(value ?? '');
  const type = round.question?.type;
  if (type === 'release_year_margin') {
    if (!/^\d+$/.test(raw)) return false;
    const number = Number(raw);
    const margin = round.difficulty === 'expert' ? 3 : round.color === 'yellow' ? 4 : 2;
    return Number.isInteger(number) && Math.abs(number - expected) <= margin;
  }
  if (type === 'release_year') return /^\d{4}$/.test(raw) && Number(raw) === expected;
  const number = Number(raw);
  if (type === 'decade') return number === expected;
  if (type === 'artist_type') return String(value).toLowerCase() === String(expected).toLowerCase();
  return String(value).trim().toLowerCase() === String(expected).trim().toLowerCase();
}
function hitsterExpected(round) {
  if (round.kind === 'music') return hitsterMusicExpected(round);
  const entry = round.soundtrack;
  if (round.difficulty === 'expert') {
    if (round.color === 'green') return entry.directors || [];
    if (round.color === 'pink') return Number(entry.releaseYear);
    if (round.color === 'purple') return entry.cast || [];
    if (round.color === 'yellow') return entry.title;
    return Math.floor(Number(entry.releaseYear) / 10) * 10;
  }
  if (round.color === 'green') return entry.mediaType;
  if (round.color === 'pink') return Number(entry.releaseYear) < 2000 ? 'before' : 'after';
  if (round.color === 'purple') return Math.floor(Number(entry.releaseYear) / 10) * 10;
  if (round.color === 'yellow') return entry.title;
  return Number(entry.releaseYear);
}
function hitsterAnswerCorrect(round, value) {
  if (round.kind === 'music') return hitsterMusicAnswerCorrect(round, value);
  const expected = hitsterExpected(round);
  if (round.difficulty === 'expert') {
    if (round.color === 'pink') return /^\d{4}$/.test(String(value ?? '')) && Number(value) === expected;
    if (round.color === 'blue') return /^\d+$/.test(String(value ?? '')) && Number(value) === expected;
    return null;
  }
  if (round.color === 'yellow' || round.color === 'blue') return null;
  if (round.color === 'purple') return Number(value) === expected;
  return String(value).toLowerCase() === String(expected).toLowerCase();
}
function hitsterRoundSolution(round) {
  if (round.kind === 'music')
    return {
      trackTitle: round.soundtrack.trackTitle,
      artistName: round.soundtrack.artistName,
      artistType: round.soundtrack.artistType,
      releaseYear: round.soundtrack.releaseYear,
      expected: hitsterMusicExpected(round)
    };
  return {
    mediaType: round.soundtrack.mediaType,
    title: round.soundtrack.title,
    releaseYear: round.soundtrack.releaseYear,
    directors: round.soundtrack.directors || [],
    cast: round.soundtrack.cast || [],
    expected: hitsterExpected(round)
  };
}
const hitsterWait = ms => new Promise(resolve => setTimeout(resolve, ms));
async function loadHitsterTrackMetadata(spotifyId, organizerId) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const metadata = await getSpotifyTrack(spotifyId, organizerId);
      if (metadata?.durationMs) return metadata;
    } catch (error) {}
    if (attempt < 2) await hitsterWait(250);
  }
  return null;
}
function hitsterStartOffset(durationMs, songSeconds, random = Math.random) {
  const duration = Number(durationMs);
  const windowMs = Math.max(0, duration - Math.max(0, Number(songSeconds) || 0) * 1000);
  return windowMs > 0 ? Math.floor(Math.min(1, Math.max(0, Number(random()) || 0)) * windowMs) : 0;
}
async function finishHitsterRound(game, round) {
  if (!round || round.status !== 'answering') return false;
  round.status = 'revealed';
  round.solution = hitsterRoundSolution(round);
  round.answers = (round.answers || []).map(answer => ({
    ...answer,
    automaticCorrect: answer.automaticCorrect ?? answer.correct ?? null,
    validatedCorrect: answer.validatedCorrect ?? (answer.status === 'pending' ? null : answer.correct),
    validationStatus: answer.validationStatus ?? (answer.status === 'pending' ? 'pending' : answer.correct ? 'correct' : 'incorrect')
  }));
  if (!round.pauseRequestedAt) {
    round.pauseRequestedAt = Date.now();
    try {
      const result = await pauseSpotify(game.hostId, game.deviceId);
      noteFallback(game, result);
      round.playbackPausedAt = Date.now();
    } catch (error) {
      round.playbackPauseError = error.message;
    }
  }
  return true;
}
async function hitsterTick(game) {
  const round = game.hitster?.currentRound;
  if (!round || round.status !== 'answering' || Date.now() < round.deadlineAt) return false;
  return finishHitsterRound(game, round);
}
function hitsterAllPlayersAnswered(round) {
  const required = Array.isArray(round?.requiredPlayerIds) ? round.requiredPlayerIds : [];
  if (!required.length) return false;
  const answered = new Set((round.answers || []).map(answer => answer.playerId));
  return required.every(playerId => answered.has(playerId));
}

async function getGameView(game, audience, options = {}) {
  if (audience === 'screen') await syncPlayback(game);
  if (isHitster(game) && (await hitsterTick(game))) await saveGame(game);
  return publicGame(game, audience, options);
}
const getLyrics = game => lyricsPayload(game);

async function createGame(data, organizer) {
  const gameType = String(data.gameType || 'bingo');
  if (gameType === 'karaoke') return require('./karaoke-service').createKaraokeGame(organizer);
  const definition = getGame(gameType);
  if (!definition) fail(400, `Joc desconegut: ${gameType}`);
  if (!definition.available) fail(400, `El joc ${definition.name} encara no està disponible`, { field: 'gameType' });
  const config = definition.normalizeConfig(data.config);
  if (gameType === 'hitster-bso' || gameType === 'hitster-music') return createHitsterGame({ data, config, gameType }, organizer);
  if (gameType === 'hitster-custom') return createHitsterCustomGame({ data, config }, organizer);
  let playlist = allPlaylists().find(item => item.id === String(data.playlistId || ''));
  if (!playlist && isSpotifyId(data)) playlist = spotifyPlaylistStub(data);
  if (!playlist) fail(400, 'Selecciona una playlist vàlida');
  const limits = playlistLimitsFor(gameType);
  assertPlaylistSize(playlistCount(playlist), limits);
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
  const players = (Array.isArray(data.players) ? data.players : [])
    .map(name => String(name).trim())
    .filter(Boolean)
    .slice(0, 40);
  const requestedFields = Array.isArray(data.cardFields) ? data.cardFields : ['number', 'title', 'artist'];
  const cardFields = ['number', 'title', 'artist'].filter(field => requestedFields.includes(field));
  if (!cardFields.length) fail(400, 'Selecciona com a mínim un camp del cartró');
  const id = core.newGameId();
  const game = {
    id,
    groupId: id,
    hostId: organizer.testBypass ? null : organizer.id,
    gameType,
    config,
    playlist,
    cardFields,
    maxSongs: count,
    playlistDisplay,
    status: 'lobby',
    drawn: [],
    paused: false,
    revealed: false,
    createdAt: Date.now(),
    players: players.map(name => ({ id: crypto.randomUUID(), name, connected: false, card: null }))
  };
  await saveGame(game);
  return publicGame(game);
}

async function createHitsterGame({ data, config, gameType = 'hitster-bso' }, organizer) {
  const music = gameType === 'hitster-music';
  let entries;
  let source;
  if (music) {
    const block = await hitsterMusicCatalog.getBlock(config.blockId);
    if (!block || !block.isActive) fail(400, 'El bloc musical no existeix o està inactiu');
    entries = await hitsterMusicCatalog.activeTracks(config.blockId);
    if (!entries.length) fail(400, 'El bloc musical no té cap cançó activa');
    source = { id: block.id, name: block.name, description: 'Bloc musical Hitster', songCount: entries.length, songs: [] };
  } else {
    entries = await hitsterCatalog.list({ active: true });
    if (!entries.length) fail(400, 'El catàleg Hitster no té cap entrada activa');
    source = {
      id: 'hitster-catalog',
      name: 'Catàleg Hitster',
      description: 'Entrades actives del catàleg Hitster',
      songCount: entries.length,
      songs: []
    };
  }
  const players = (Array.isArray(data.players) ? data.players : [])
    .map(name => String(name).trim())
    .filter(Boolean)
    .slice(0, 40);
  const id = core.newGameId();
  const game = {
    id,
    groupId: id,
    hostId: organizer.testBypass ? null : organizer.id,
    gameType,
    config,
    playlist: source,
    cardFields: [],
    maxSongs: entries.length,
    playlistDisplay: { show: false, onlyDiscovered: false },
    status: 'lobby',
    drawn: [],
    paused: false,
    revealed: false,
    createdAt: Date.now(),
    players: players.map(name => ({ id: crypto.randomUUID(), name, connected: false, card: null })),
    hitster: { usedSoundtrackIds: [], currentRound: null }
  };
  await saveGame(game);
  return publicGame(game);
}

async function createHitsterCustomGame({ data, config }, organizer) {
  let playlist = allPlaylists().find(item => item.id === String(data.playlistId || ''));
  if (!playlist && isSpotifyId(data)) playlist = spotifyPlaylistStub(data);
  if (!playlist) fail(400, 'Selecciona una playlist vàlida');
  if (!playlist.songs?.length) playlist = await loadSpotifyPlaylist(playlist.spotifyUrl || playlist.id, organizer.id, null);
  playlist = normalizePlaylistNumbers(playlist);
  assertPlaylistSize(playlist.songs.length, null);
  const players = (Array.isArray(data.players) ? data.players : [])
    .map(name => String(name).trim())
    .filter(Boolean)
    .slice(0, 40);
  const id = core.newGameId();
  const game = {
    id,
    groupId: id,
    hostId: organizer.testBypass ? null : organizer.id,
    gameType: 'hitster-custom',
    config,
    playlist,
    cardFields: [],
    maxSongs: playlist.songs.length,
    playlistDisplay: { show: false, onlyDiscovered: false },
    status: 'lobby',
    drawn: [],
    paused: false,
    revealed: false,
    createdAt: Date.now(),
    musicbrainzContact: organizer.email || (organizer.testBypass ? 'test@example.com' : null),
    players: players.map(name => ({ id: crypto.randomUUID(), name, connected: false, card: null })),
    hitster: { usedSoundtrackIds: [], skippedTrackIds: [], currentRound: null }
  };
  await saveGame(game);
  return publicGame(game);
}

// Partida sense sala ni cartrons: neix en 'playing' i no té jugadors.
async function createDiscoveryGame({ gameType, config, playlist, playlistDisplay, count }, organizer) {
  if (!playlist.songs?.length)
    playlist = normalizePlaylistNumbers(
      await loadSpotifyPlaylist(playlist.spotifyUrl || playlist.id.replace(/^spotify-/, ''), organizer.id, playlistLimitsFor(gameType))
    );
  const id = core.newGameId();
  const game = {
    id,
    groupId: id,
    hostId: organizer.testBypass ? null : organizer.id,
    gameType,
    config,
    playlist,
    cardFields: ['number', 'title', 'artist'],
    maxSongs: playlist.songs.length || count,
    playlistDisplay,
    status: 'playing',
    drawn: [],
    paused: false,
    revealed: false,
    createdAt: Date.now(),
    players: []
  };
  await saveGame(game);
  return publicGame(game);
}

// Llista pública de la playlist (QR de Descobriment o swipe del cartró de bingo): només número, títol i intèrpret.
function getSongs(game) {
  if (!game.playlistDisplay?.show) fail(404, 'Llista no disponible');
  const onlyDiscovered = Boolean(game.playlistDisplay.onlyDiscovered);
  const revealed = new Set(game.drawn.filter(song => song.revealed).map(song => Number(song.playlistNumber)));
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
    } catch {}
  }
  game.status = 'finished';
  game.paused = false;
  await saveGame(game);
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
      playlistLimitsFor(game.gameType)
    );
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
  if (isHitster(game)) {
    const connectedPlayers = game.players.filter(
      player => player.connected || (player.lastSeenAt && Date.now() - player.lastSeenAt < 30000)
    );
    if (!connectedPlayers.length) fail(400, 'Encara no hi ha cap jugador connectat');
    connectedPlayers.forEach(player => {
      if (!player.card) player.card = createCard(game, player.id);
    });
    game.status = 'playing';
    await saveGame(game);
    return publicGame(game);
  }
  if (data.playlistId) {
    let selected = allPlaylists().find(item => item.id === String(data.playlistId));
    if (isSpotifyId(data)) selected = spotifyPlaylistStub(data);
    if (!selected) fail(400, 'Selecciona una playlist vàlida');
    assertPlaylistSize(playlistCount(selected), playlistLimitsFor(game.gameType));
    if (hasStarted(game)) fail(409, 'No pots canviar la playlist quan la partida ja ha començat');
    game.playlist = normalizePlaylistNumbers(capPlaylist(selected, playlistLimitsFor(game.gameType)));
  }
  if (!game.playlist.songs?.length)
    game.playlist = await loadSpotifyPlaylist(
      game.playlist.spotifyUrl || game.playlist.id.replace(/^spotify-/, ''),
      organizer.id,
      playlistLimitsFor(game.gameType)
    );
  game.maxSongs = game.playlist.songs.length;
  const connectedPlayers = game.players.filter(player => player.connected || (player.lastSeenAt && Date.now() - player.lastSeenAt < 30000));
  if (!connectedPlayers.length) fail(400, 'Encara no hi ha cap jugador connectat');
  try {
    connectedPlayers.forEach(player => {
      if (!player.card) player.card = createCard(game, player.id);
    });
  } catch (error) {
    fail(400, error.message);
  }
  game.status = 'playing';
  await saveGame(game);
  return publicGame(game);
}

async function joinGame(game, data) {
  assertAcceptsPlayers(game);
  const requestedName = String(data.name || '')
    .trim()
    .replace(/\s+/g, ' ');
  let player =
    game.players.find(p => p.id === data.playerId) ||
    game.players[Number(String(data.playerId || '').replace(/^p/, '')) - 1] ||
    game.players.find(p => p.name.toLowerCase() === requestedName.toLowerCase());
  if (!player && requestedName && game.players.length < 40) {
    if (game.players.some(p => p.name.toLowerCase() === requestedName.toLowerCase()))
      fail(409, 'Aquest nom ja està en ús. Tria’n un altre.');
    player = { id: crypto.randomUUID(), name: requestedName, connected: false, card: null };
    game.players.push(player);
  }
  if (!player && requestedName && game.status === 'playing') fail(409, 'La partida és plena i no admet més jugadors');
  if (!player) fail(400, 'Aquest jugador no forma part de la partida');
  const recoveryByName = game.status === 'playing' && !data.playerId && Boolean(requestedName);
  const wasPreconfigured = !player.joinTokenHash;
  let joinToken = String(data.joinToken || '');
  if (player.joinTokenHash) {
    if (recoveryByName) {
      joinToken = crypto.randomBytes(24).toString('hex');
      player.joinTokenHash = tokenHash(joinToken);
    } else if (!joinToken || player.joinTokenHash !== tokenHash(joinToken))
      fail(401, 'Token de jugador invàlid', { code: 'participant_auth_required' });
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
    } catch (error) {
      fail(400, error.message);
    }
  }
  if (cards && game.status === 'playing') {
    if (!player.card) {
      try {
        player.card = createCard(game, player.id);
      } catch (error) {
        fail(400, error.message);
      }
    } else syncDrawnMarks(game, player.card);
  }
  await saveGame(game);
  await touchParticipant(game.id, player.id, joinToken);
  return {
    player: { id: player.id, name: player.name },
    joinToken,
    card: player.card,
    game: publicGame(game, 'player', { playerId: player.id })
  };
}

async function changePlaylist(game, data) {
  assertNotKaraoke(game);
  let playlist = allPlaylists().find(item => item.id === String(data.playlistId || ''));
  if (isSpotifyId(data)) playlist = spotifyPlaylistStub(data);
  if (!playlist) fail(400, 'Selecciona una playlist vàlida');
  assertPlaylistSize(playlistCount(playlist), playlistLimitsFor(game.gameType));
  playlist = normalizePlaylistNumbers(capPlaylist(playlist, playlistLimitsFor(game.gameType)));
  if (hasStarted(game)) fail(409, 'No pots canviar la playlist quan la partida ja ha començat');
  game.playlist = playlist;
  game.maxSongs = playlist.songs.length;
  await saveGame(game);
  return publicGame(game);
}

async function heartbeat(game, data) {
  assertAcceptsPlayers(game);
  if (!(await touchParticipant(game.id, data.playerId, data.joinToken)))
    fail(401, 'Token de jugador invàlid', { code: 'participant_auth_required' });
  return { ok: true, at: Date.now() };
}

async function markCell(game, data) {
  assertNotKaraoke(game);
  assertAcceptsPlayers(game);
  if (!(await touchParticipant(game.id, data.playerId, data.joinToken)))
    fail(401, 'Token de jugador invàlid', { code: 'participant_auth_required' });
  const player = game.players.find(item => item.id === data.playerId);
  if (isHitster(game)) return markHitsterCell(game, data, player);
  const cell = player?.card?.cells?.find(item => item.id === String(data.cellId || ''));
  if (!cell || cell.empty) fail(404, 'Casella no trobada');
  cell.marked = Boolean(data.marked);
  await saveGame(game);
  return { ok: true, cell: { id: cell.id, marked: cell.marked } };
}

async function prepareHitsterRound(game, organizer) {
  if (!isHitster(game)) fail(400, 'Aquesta acció només està disponible a Hitster BSO');
  if (game.status !== 'playing') fail(409, 'La partida encara no està iniciada');
  const previous = game.hitster?.currentRound;
  if (previous?.status === 'answering') fail(409, 'Ja hi ha una pregunta activa');
  const entries = isHitsterMusic(game)
    ? await hitsterMusicCatalog.activeTracks(game.config.blockId)
    : isHitsterCustom(game)
      ? (game.playlist.songs || []).map(song => ({
          id: song.spotifyId || song.uri || song.number,
          spotifyId: song.spotifyId,
          trackTitle: song.title,
          artistName: song.artist,
          artistType: null,
          releaseYear: song.year || null,
          isrc: song.isrc || null,
          sourceSong: song
        }))
      : await hitsterCatalog.list({ active: true });
  const used = new Set(game.hitster?.usedSoundtrackIds || []);
  const skipped = new Set(game.hitster?.skippedTrackIds || []);
  const remaining = entries.filter(entry => !used.has(entry.id) && !skipped.has(entry.id));
  if (!remaining.length) fail(400, 'No queden entrades Hitster disponibles');
  const shuffled = remaining
    .slice()
    .sort(() => Math.random() - 0.5)
    .slice(0, Math.min(10, remaining.length));
  const prepareRoundId = crypto.randomUUID();
  let entry;
  let song;
  let color;
  for (const candidate of shuffled) {
    color = HITSTER_COLORS[Math.floor(Math.random() * HITSTER_COLORS.length)];
    song = isHitsterMusic(game)
      ? {
          title: candidate.trackTitle,
          artist: candidate.artistName,
          year: candidate.releaseYear,
          spotifyId: candidate.spotifyId,
          uri: `spotify:track:${candidate.spotifyId}`
        }
      : isHitsterCustom(game)
        ? {
            ...(candidate.sourceSong || {}),
            title: candidate.trackTitle,
            artist: candidate.artistName,
            year: candidate.releaseYear,
            spotifyId: candidate.spotifyId,
            uri: candidate.sourceSong?.uri || `spotify:track:${candidate.spotifyId}`
          }
        : hitsterSong(candidate);
    if (isHitsterCustom(game)) {
      const resolved = await musicbrainz.resolve(song, {
        contact: organizer.email || game.musicbrainzContact,
        gameId: game.id,
        roundId: prepareRoundId
      });
      if (resolved.status !== 'matched') {
        game.hitster.skippedTrackIds ||= [];
        game.hitster.skippedTrackIds.push(candidate.id);
        continue;
      }
      if (color === 'green' && game.config.difficulty !== 'expert' && !['artista', 'grupo'].includes(resolved.artistType)) {
        game.hitster.skippedTrackIds ||= [];
        game.hitster.skippedTrackIds.push(candidate.id);
        continue;
      }
      entry = {
        id: candidate.id,
        spotifyId: candidate.spotifyId,
        trackTitle: resolved.trackTitle,
        artistName: resolved.artistName,
        artistType: resolved.artistType,
        releaseYear: resolved.releaseYear,
        musicbrainzId: resolved.musicbrainzId,
        confidence: resolved.confidence
      };
      song = { ...song, title: entry.trackTitle, artist: entry.artistName, year: entry.releaseYear };
      break;
    }
    entry = candidate;
    break;
  }
  if (!entry) fail(503, 'No s’ha trobat cap cançó prou fiable per preparar la ronda', { code: 'hitster_custom_prepare_failed' });
  const startedAt = Date.now();
  let playableSong = song;
  if (song.spotifyId) {
    const metadata = await loadHitsterTrackMetadata(song.spotifyId, organizer.id);
    if (metadata) playableSong = { ...song, uri: metadata.uri || song.uri, durationMs: metadata.durationMs, image: metadata.image || null };
  }
  const startOffsetMs = hitsterStartOffset(playableSong.durationMs, game.config.songSeconds);
  game.hitster ||= { usedSoundtrackIds: [], currentRound: null };
  const difficulty = game.config.difficulty === 'expert' ? 'expert' : 'basic';
  const round = {
    id: prepareRoundId,
    kind: isHitsterMusic(game) || isHitsterCustom(game) ? 'music' : 'bso',
    soundtrack: entry,
    difficulty,
    color,
    question:
      isHitsterMusic(game) || isHitsterCustom(game)
        ? hitsterMusicQuestion(color, entry, difficulty)
        : hitsterQuestion(color, { ...entry, difficulty }),
    startedAt,
    deadlineAt: startedAt + game.config.songSeconds * 1000,
    status: 'answering',
    answers: [],
    requiredPlayerIds: game.players.map(player => player.id),
    startOffsetMs
  };
  try {
    const playback = await playSpotifySong(game, playableSong, organizer.id, { positionMs: startOffsetMs });
    noteFallback(game, playback);
    game.playback = startPlayback(game.playback, startedAt);
    game.paused = false;
    round.playback = { uri: playback.uri, image: playback.image, durationMs: playback.durationMs };
  } catch (error) {
    round.playbackError = error.message;
  }
  game.hitster.usedSoundtrackIds.push(entry.id);
  game.hitster.currentRound = round;
  await saveGame(game);
  return publicGame(game);
}

async function startHitsterRound(game, organizer) {
  if (hitsterPrepareLocks.has(game.id)) fail(409, 'La cançó encara s’està preparant', { code: 'hitster_prepare_in_progress' });
  hitsterPrepareLocks.add(game.id);
  game.hitster ||= { usedSoundtrackIds: [], skippedTrackIds: [], currentRound: null };
  game.hitster.prepare = { status: 'preparing', startedAt: Date.now() };
  await saveGame(game);
  try {
    const result = await prepareHitsterRound(game, organizer);
    game.hitster.prepare = { status: 'ready', completedAt: Date.now() };
    await saveGame(game);
    return publicGame(game);
  } catch (error) {
    game.hitster.prepare = { status: 'failed', completedAt: Date.now(), message: error.message };
    await saveGame(game);
    throw error;
  } finally {
    hitsterPrepareLocks.delete(game.id);
  }
}

async function answerHitster(game, data) {
  if (!isHitster(game)) fail(400, 'Aquesta acció només està disponible a Hitster');
  const round = game.hitster?.currentRound;
  if (!round) fail(409, 'No hi ha cap pregunta activa');
  if (await hitsterTick(game)) await saveGame(game);
  if (round.status !== 'answering') fail(409, 'El temps de resposta ja s’ha acabat');
  const player = game.players.find(item => item.id === data.playerId);
  if (!player) fail(404, 'Jugador no trobat');
  if (round.answers.some(answer => answer.playerId === player.id)) fail(409, 'Ja has respost aquesta pregunta');
  const value = data.value;
  if (value === undefined || value === null || String(value).trim() === '') fail(400, 'La resposta no pot estar buida');
  if (round.question?.type === 'release_year' && !/^\d{4}$/.test(String(value).trim())) fail(400, 'L’any ha de tenir exactament 4 xifres');
  if (round.question?.type === 'decade' && !(round.question.options || []).map(Number).includes(Number(value)))
    fail(400, 'Selecciona una dècada vàlida');
  const automaticCorrect = hitsterAnswerCorrect(round, value);
  const validationStatus = automaticCorrect === null ? 'pending' : automaticCorrect ? 'correct' : 'incorrect';
  round.answers.push({
    playerId: player.id,
    playerName: player.name,
    value,
    submittedAt: Date.now(),
    automaticCorrect,
    validatedCorrect: automaticCorrect,
    validationStatus,
    status: validationStatus,
    correct: automaticCorrect
  });
  if (hitsterAllPlayersAnswered(round)) await finishHitsterRound(game, round);
  await saveGame(game);
  return { ok: true, answer: round.answers.at(-1), game: publicGame(game, 'player', { playerId: player.id }) };
}

async function resolveHitsterAnswer(game, data) {
  if (!isHitster(game)) fail(400, 'Aquesta acció només està disponible a Hitster BSO');
  const round = game.hitster?.currentRound;
  const answer = round?.answers?.find(item => item.playerId === data.playerId);
  if (!answer) fail(404, 'Resposta no trobada');
  if (round.status === 'answering') await hitsterTick(game);
  if (round.status === 'answering') fail(409, 'El temps de resposta encara no s’ha acabat');
  answer.validatedCorrect = Boolean(data.correct);
  answer.validationStatus = answer.validatedCorrect ? 'correct' : 'incorrect';
  answer.status = answer.validationStatus;
  answer.correct = answer.validatedCorrect;
  await saveGame(game);
  return publicGame(game);
}

async function confirmHitsterRound(game) {
  if (!isHitster(game)) fail(400, 'Aquesta acció només està disponible a Hitster BSO');
  const round = game.hitster?.currentRound;
  if (!round) fail(409, 'No hi ha cap pregunta activa');
  if (round.status === 'answering') await hitsterTick(game);
  if (round.status === 'answering') fail(409, 'El temps de resposta encara no s’ha acabat');
  if (
    (round.answers || []).some(
      answer =>
        (answer.validationStatus ?? answer.status) === 'pending' ||
        answer.validatedCorrect === null ||
        answer.validatedCorrect === undefined
    )
  )
    fail(409, 'Encara hi ha respostes pendents de validar');
  round.validationConfirmedAt ||= Date.now();
  round.status = 'confirmed';
  await saveGame(game);
  return publicGame(game);
}

async function markHitsterCell(game, data, player) {
  if (!isHitster(game) || game.status !== 'playing') fail(409, 'La partida no està activa');
  const cell = player?.card?.cells?.find(item => item.id === String(data.cellId || ''));
  if (!cell || cell.empty) fail(404, 'Casella no trobada');
  cell.marked = Boolean(data.marked);
  await saveGame(game);
  return { ok: true, cell: { id: cell.id, marked: cell.marked } };
}

async function setHitsterCorrectColor(game, data) {
  if (!isHitster(game)) fail(400, 'Aquesta acció només està disponible a Hitster BSO');
  const player = game.players.find(item => item.id === data.playerId);
  if (!player) fail(404, 'Jugador no trobat');
  const color = String(data.color || game.hitster?.currentRound?.color || '');
  if (!HITSTER_COLORS.includes(color)) fail(400, 'Color Hitster invàlid');
  game.hitster ||= { usedSoundtrackIds: [], currentRound: null };
  game.hitster.correctColors ||= {};
  const colors = new Set(game.hitster.correctColors[player.id] || []);
  if (data.correct === false || (data.correct === undefined && colors.has(color))) colors.delete(color);
  else colors.add(color);
  game.hitster.correctColors[player.id] = [...colors].sort();
  await saveGame(game);
  return publicGame(game);
}

async function pauseGame(game, organizer) {
  noteFallback(game, await pauseSpotify(organizer.id, game.deviceId));
  game.paused = true;
  pausePlayback(game.playback);
  await saveGame(game);
  return publicGame(game);
}
async function resumeGame(game, organizer) {
  noteFallback(game, await resumeSpotify(organizer.id, game.deviceId));
  game.paused = false;
  resumePlayback(game.playback);
  await saveGame(game);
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
  return publicGame(game);
}

async function revealSong(game) {
  assertNotKaraoke(game);
  if (!game.drawn.length) fail(400, 'Encara no hi ha cap cançó per revelar');
  game.revealed = true;
  game.drawn.at(-1).revealed = true;
  await saveGame(game);
  return publicGame(game);
}

async function drawSong(game, organizer) {
  assertNotKaraoke(game);
  if (game.drawn.length >= game.maxSongs) fail(400, 'Ja s’han extret totes les cançons configurades');
  const remaining = game.playlist.songs.filter(song => !game.drawn.some(d => d.title === song.title && d.artist === song.artist));
  const selected = remaining[Math.floor(Math.random() * remaining.length)];
  // La lletra es busca en paral·lel a la reproducció; no la retarda i, si falla, la jugada continua.
  const lyricsTask = lyricsMode(game) === 'off' ? null : ensureLyrics(selected);
  const playback = await playSpotifySong(game, selected, organizer.id);
  noteFallback(game, playback);
  game.paused = false;
  game.revealed = false;
  game.playback = startPlayback(game.playback, Date.now());
  game.drawn.push({
    number: game.drawn.length + 1,
    playlistNumber: selected.number,
    title: selected.title,
    artist: selected.artist,
    year: playback.year || selected.year || null,
    image: playback.image,
    spotifyUri: playback.uri,
    durationMs: playback.durationMs || selected.durationMs || null,
    at: Date.now(),
    revealed: false
  });
  if (lyricsTask) await Promise.race([lyricsTask, new Promise(resolve => setTimeout(resolve, LYRICS_DRAW_WAIT_MS))]);
  await saveGame(game);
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
  setHitsterCorrectColor,
  touchParticipant,
  hitsterStartOffset,
  hitsterMusicQuestion,
  hitsterMusicExpected,
  hitsterMusicAnswerCorrect
};
