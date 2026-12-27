const { body, send } = require('../response');
const { allPlaylists, playlistSummary } = require('../services/playlist-service');
const { loadSpotifyPlaylist, spotifyStatus } = require('../services/spotify-service');
const { authenticateOrganizer } = require('../auth/organizer-auth');

async function handle(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean);
  if (req.method === 'GET' && parts.length === 2) return send(res, 200, allPlaylists().map(playlistSummary));
  if (req.method === 'POST' && parts[2] === 'import') {
    const organizer = await authenticateOrganizer(req);
    if (!organizer) return send(res, 401, { error: 'Cal iniciar sessió com a organitzador', code: 'organizer_auth_required' });
    const status = await spotifyStatus(organizer.id);
    if (!status.authenticated) return send(res, 401, { error: 'Connecta primer el compte de Spotify', code: 'spotify_auth_required' });
    return send(res, 201, playlistSummary(await loadSpotifyPlaylist((await body(req)).url, organizer.id)));
  }
  return false;
}
module.exports = { handle };
