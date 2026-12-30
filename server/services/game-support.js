// Helpers compartits pels jocs: avisos de reproducció, comprovacions de tipus de partida, mida de la playlist i
// sincronització del rellotge de reproducció. Cap mòdul de joc depèn de la façana (game-service.js), només d'aquest.
const { savePlayback } = require('../db/repositories');
const { isKaraoke, usesPlayers } = require('../games-catalog');
const { lyricsMode } = require('../lyrics/lyrics');
const { applyProgress } = require('../lyrics/playback');
const { fail } = require('./errors');
const { spotifyPlaybackProgress } = require('./spotify-service');
const { sampleSongs } = require('../spotify/client');

const DEVICE_FALLBACK_WARNING = 'El dispositiu triat no està disponible: sona al dispositiu actiu de Spotify.';

// Avís transitori (no es desa): només indica si l'última ordre de reproducció ha caigut al dispositiu actiu.
const noteFallback = (game, result) => {
  game.playbackWarning = result?.deviceFallback ? DEVICE_FALLBACK_WARNING : null;
};

const PLAYBACK_SYNC_INTERVAL_MS = 12000;

const lastPlaybackSync = new Map();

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
  isHitsterMusic,
  isHitsterCustom
};
