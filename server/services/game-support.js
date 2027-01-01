// Helpers compartits pels jocs: avisos de reproducció, comprovacions de tipus de partida, mida de la playlist i
// sincronització del rellotge de reproducció. Cap mòdul de joc depèn de la façana (game-service.js), només d'aquest.
const { savePlayback } = require('../db/repositories');
const { isKaraoke, isHitster, isHitsterCustom, usesPlayers } = require('../games-catalog');
const { lyricsMode } = require('../lyrics/lyrics');
const { applyProgress } = require('../lyrics/playback');
const { fail } = require('./errors');
const { spotifyPlaybackProgress } = require('./spotify-service');
const { sampleSongs } = require('../spotify/client');
const { currentRound, hitsterOf } = require('../rounds');

const DEVICE_FALLBACK_WARNING = 'El dispositiu triat no està disponible: sona al dispositiu actiu de Spotify.';

// Avís transitori (no es desa): només indica si l'última ordre de reproducció ha caigut al dispositiu actiu.
const noteFallback = (game, result) => {
  game.playbackWarning = result?.deviceFallback ? DEVICE_FALLBACK_WARNING : null;
};

const PLAYBACK_SYNC_INTERVAL_MS = 12000;

const lastPlaybackSync = new Map();

// Corregeix el rellotge de la cançó amb la posició real de Spotify (com a molt un cop cada 12 s per partida).
async function syncPlayback(game) {
  const last = currentRound(game);
  if (
    game.status !== 'playing' ||
    game.paused ||
    !last?.song.uri ||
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
    if (!progress?.isPlaying || progress.uri !== last.song.uri) return;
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

// `limits` ({ max }) només existeix als jocs amb tall (Bingo). Si la playlist té més cançons que el màxim, en tria el màxim a l'atzar (una sola vegada; es desa amb la partida).
function capPlaylist(playlist, limits) {
  if (!limits || !playlist.songs?.length) return playlist;
  const songs = sampleSongs(playlist.songs, limits.max);
  return songs === playlist.songs ? playlist : { ...playlist, songCount: songs.length, songs };
}

// Qualsevol playlist amb almenys una cançó és vàlida per a tots els jocs. Si és massa gran el joc la retalla a l'atzar
// (vegeu `capPlaylist`) i si és massa curta per al cartró ho diu la validació del joc (`validate` del catàleg).
function assertPlaylistSize(count) {
  if (count < 1) fail(400, 'La playlist no té cap cançó');
}

// Karaoke no té cartrons, playlist ni extraccions: les accions de joc es rebutgen.
const assertNotKaraoke = game => {
  if (isKaraoke(game)) fail(400, 'Aquesta acció no està disponible en una sessió de Karaoke', { code: 'karaoke_not_supported' });
};

const assertAcceptsPlayers = game => {
  if (!usesPlayers(game)) fail(400, 'Aquesta partida no admet jugadors');
};

const hasStarted = game => game.rounds?.length || game.players.some(player => player.card);

const assertHitster = game => {
  if (!isHitster(game)) fail(400, 'Aquesta acció només està disponible a Hitster');
};

// Ronda Hitster actual (pregunta activa o ja revelada); falla si encara no n'hi ha cap.
const requireHitsterRound = game => {
  const current = currentRound(game);
  const round = hitsterOf(current);
  if (!round) fail(409, 'No hi ha cap pregunta activa');
  return { current, round };
};

module.exports = {
  noteFallback,
  syncPlayback,
  normalizePlaylistNumbers,
  spotifyPlaylistStub,
  isSpotifyId,
  playlistCount,
  effectiveCount,
  capPlaylist,
  assertPlaylistSize,
  assertNotKaraoke,
  assertAcceptsPlayers,
  hasStarted,
  isHitster,
  isHitsterCustom,
  assertHitster,
  requireHitsterRound
};
