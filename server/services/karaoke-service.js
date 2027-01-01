// Regles del mode Karaoke: sessió, cerca, cua de peticions i «Reprodueix». Sense HTTP ni auth (les rutes ja
// han resolt qui actua: `{ organizer }` o `{ player: { id, name } }`).
// «Reprodueix» deixa la partida igual que un `draw`: la cançó entra a `game.rounds` ja revelada, amb el seu rellotge
// de reproducció. Així la pantalla, la lletra, la pausa i la sincronització no distingeixen Karaoke d'un joc.
const core = require('../game');
const { saveGame, touchParticipant } = require('../db/repositories');
const { enqueueRequest, cancelRequest, takeNextRequest, restoreRequest } = require('../db/karaoke-queue');
const { searchSpotifyTracks, getSpotifyTrack, playSpotifySong } = require('./spotify-service');
const { ensureLyrics } = require('../lyrics/lyrics');
const { startPlayback } = require('../lyrics/playback');
const { startRound } = require('../rounds');
const { KARAOKE_MAX_QUEUE } = require('../config');
const { isKaraoke } = require('../games-catalog');
const { GameError } = require('./errors');
const { gameLog, logGameCreated, sourceOf } = require('./game-log');

const { publicGame } = core;
const SEARCH_LIMIT_PER_MINUTE = 30;
const ORGANIZER_NAME = 'Organitzador';
const searchHits = new Map();

const fail = (status, message, extra) => {
  throw new GameError(status, message, extra);
};
const assertKaraoke = game => {
  if (!isKaraoke(game)) fail(400, 'Aquesta partida no és una sessió de Karaoke');
};
const viewFor = (game, actor) => (actor.player ? publicGame(game, 'player', { playerId: actor.player.id }) : publicGame(game, 'admin'));

async function createKaraokeGame(organizer) {
  const id = core.newGameId();
  const game = {
    id,
    groupId: id,
    hostId: organizer.testBypass ? null : organizer.id,
    gameType: 'karaoke',
    config: { lyrics: 'always' },
    playlist: { id: 'karaoke', name: 'Karaoke', songs: [], songCount: 0 },
    cardFields: ['number', 'title', 'artist'],
    maxSongs: 0,
    playlistDisplay: { show: false, onlyDiscovered: false },
    status: 'playing',
    rounds: [],
    paused: false,
    revealed: false,
    createdAt: Date.now(),
    players: [],
    karaokeQueue: []
  };
  await saveGame(game);
  logGameCreated(game, organizer);
  return publicGame(game);
}

// Un jugador s'identifica amb el seu token (el mateix que el heartbeat); retorna { id, name }.
async function authenticatePlayer(game, playerId, joinToken) {
  const player = game.players.find(item => item.id === playerId);
  if (!player || !(await touchParticipant(game.id, playerId, joinToken)))
    fail(401, 'Token de jugador invàlid', { code: 'participant_auth_required' });
  return { id: player.id, name: player.name };
}

// Finestra lliscant d'un minut per jugador (best-effort: en memòria de cada instància).
function checkSearchRate(game, playerId, now = Date.now()) {
  const key = `${game.id}:${playerId}`;
  const hits = (searchHits.get(key) || []).filter(time => now - time < 60000);
  if (hits.length >= SEARCH_LIMIT_PER_MINUTE) {
    searchHits.set(key, hits);
    fail(429, 'Massa cerques seguides. Espera un moment.', { code: 'search_rate_limited' });
  }
  hits.push(now);
  searchHits.set(key, hits);
}

async function search(game, query, actor) {
  assertKaraoke(game);
  const text = String(query || '').trim();
  if (text.length < 2) return { results: [] };
  if (actor.player) checkSearchRate(game, actor.player.id);
  return { results: await searchSpotifyTracks(text, game.hostId) };
}

// Valida la cançó contra Spotify, comprova que té lletra (només aquí, no per a tots els candidats) i l'afegeix al final.
async function request(game, data, actor) {
  assertKaraoke(game);
  const queue = game.karaokeQueue || [];
  const duplicate = () => fail(409, 'Ja tens una cançó a la cua. Cancel·la-la o espera que soni.', { code: 'already_requested' });
  const full = () => fail(409, `La cua és plena (${KARAOKE_MAX_QUEUE} cançons). Espera que se'n alliberi una.`, { code: 'queue_full' });
  if (actor.player && queue.some(item => item.participantId === actor.player.id)) duplicate();
  if (queue.length >= KARAOKE_MAX_QUEUE) full();
  const track = await getSpotifyTrack(data.trackId, game.hostId);
  if (!track) fail(404, 'No s’ha trobat la cançó a Spotify', { code: 'track_not_found' });
  const lyrics = await ensureLyrics(track);
  if (lyrics.status === 'error') fail(503, 'No s’ha pogut comprovar la lletra. Torna-ho a provar.', { code: 'lyrics_check_failed' });
  if (lyrics.status !== 'found') fail(422, 'Aquesta cançó no té lletra i no es pot afegir.', { code: 'no_lyrics' });
  const song = {
    id: track.id,
    uri: track.uri,
    title: track.title,
    artist: track.artist,
    durationMs: track.durationMs,
    image: track.image,
    year: track.year
  };
  const result = await enqueueRequest(game, { participantId: actor.player?.id || null, name: actor.player?.name || ORGANIZER_NAME, song });
  if (result.status === 'duplicate') duplicate();
  if (result.status === 'full') full();
  gameLog(game).info('karaoke.requested', {
    playerId: actor.player?.id,
    playerName: actor.player?.name || ORGANIZER_NAME,
    trackId: track.id,
    title: track.title,
    artist: track.artist,
    queueLength: queue.length + 1
  });
  return viewFor(game, actor);
}

async function cancel(game, data, actor) {
  assertKaraoke(game);
  const result = await cancelRequest(game, String(data.requestId || ''), actor.player ? actor.player.id : null);
  if (result === 'forbidden') fail(403, 'Només pots cancel·lar la teva petició', { code: 'not_your_request' });
  if (result === 'started') fail(409, 'Aquesta cançó ja ha començat a sonar', { code: 'request_started' });
  if (result === 'not_found') fail(404, 'La petició no existeix o ja no és a la cua', { code: 'request_not_found' });
  gameLog(game).info('karaoke.cancelled', {
    requestId: String(data.requestId || ''),
    ...(actor.player ? { playerId: actor.player.id, playerName: actor.player.name } : { source: 'organizer' })
  });
  return viewFor(game, actor);
}

// «Reprodueix»: pren la primera petició i la fa sonar. Si Spotify falla, la petició torna a la cua.
async function play(game, organizer) {
  assertKaraoke(game);
  const item = await takeNextRequest(game);
  if (!item) fail(409, 'No hi ha cap petició a la cua', { code: 'queue_empty' });
  let playback;
  try {
    playback = await playSpotifySong(game, item.song, organizer.id);
  } catch (error) {
    await restoreRequest(game, item);
    gameLog(game).warn('song.play_failed', { requestId: item.id, title: item.song.title, reason: error.message, code: error.code });
    throw error;
  }
  game.playbackWarning = playback.deviceFallback ? 'El dispositiu triat no està disponible: sona al dispositiu actiu de Spotify.' : null;
  const startedAt = Date.now();
  game.paused = false;
  game.revealed = true;
  game.playback = startPlayback(null, startedAt); // cada cançó comença amb la sincronització a zero
  const { number } = startRound(game, {
    song: {
      title: item.song.title,
      artist: item.song.artist,
      year: playback.year || item.song.year || null,
      cover: playback.image || item.song.image || null,
      uri: playback.uri,
      durationMs: playback.durationMs || item.song.durationMs || null
    },
    revealed: true,
    startedAt,
    extra: { karaoke: { requestedBy: item.name, requestId: item.id } }
  });
  await saveGame(game);
  gameLog(game).info('karaoke.played', {
    number,
    requestId: item.id,
    title: item.song.title,
    requestedBy: item.name,
    source: sourceOf(organizer)
  });
  return publicGame(game);
}

module.exports = { SEARCH_LIMIT_PER_MINUTE, createKaraokeGame, authenticatePlayer, search, request, cancel, play };
