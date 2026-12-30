const { port } = require('../state');

// Permisos que demanem a Spotify; compartit per totes les versions.
const spotifyScopes =
  'streaming user-read-playback-state user-modify-playback-state playlist-read-private playlist-read-collaborative playlist-modify-public playlist-modify-private';

function spotifyRedirectUri() {
  return process.env.SPOTIFY_REDIRECT_URI || `http://127.0.0.1:${port}/api/spotify/callback`;
}

module.exports = { spotifyScopes, spotifyRedirectUri };
