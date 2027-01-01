// Descobriment: partida sense sala ni jugadors. L'organitzador la crea i ja neix en 'playing'.
const core = require('../game');
const { saveGame } = require('../db/repositories');
const { publicGame } = core;
const { playlistLimitsFor } = require('../games-catalog');
const { normalizePlaylistNumbers } = require('./game-support');
const { loadSpotifyPlaylist } = require('./spotify-service');
const { sampleSongs } = require('../spotify/client');
const { logGameCreated } = require('./game-log');

function limitDiscoveryPlaylist(playlist, config) {
  if (config?.songLimitEnabled !== true || !playlist?.songs?.length) return playlist;
  const songs = sampleSongs(playlist.songs, config.songLimit);
  return songs === playlist.songs ? playlist : { ...playlist, songs, songCount: songs.length };
}

// Partida sense sala ni cartrons: neix en 'playing' i no té jugadors.
async function createDiscoveryGame({ gameType, config, playlist, playlistDisplay, count }, organizer) {
  if (!playlist.songs?.length)
    playlist = normalizePlaylistNumbers(
      await loadSpotifyPlaylist(playlist.spotifyUrl || playlist.id.replace(/^spotify-/, ''), organizer.id, playlistLimitsFor(gameType))
    );
  playlist = limitDiscoveryPlaylist(playlist, config);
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
    rounds: [],
    paused: false,
    revealed: false,
    createdAt: Date.now(),
    players: []
  };
  await saveGame(game);
  logGameCreated(game, organizer);
  return publicGame(game);
}

module.exports = { createDiscoveryGame, limitDiscoveryPlaylist };
