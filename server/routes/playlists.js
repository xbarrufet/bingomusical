const { body, send } = require('../response');
const { allPlaylists, playlistSummary } = require('../services/playlist-service');
const { loadSpotifyPlaylist } = require('../services/spotify-service');
const credentialsStore = require('../spotify/credentials');
const { requireOrganizer } = require('../auth/organizer-auth');

async function handle(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean);
  if (req.method === 'GET' && parts.length === 2) return send(res, 200, allPlaylists().map(playlistSummary));
  if (req.method === 'POST' && parts[2] === 'import') {
    const organizer = await requireOrganizer(req, res);
    if (!organizer) return true;
    const testToken = process.env.NODE_ENV === 'test' && process.env.SPOTIFY_TEST_ACCESS_TOKEN;
    if (!testToken && !(await credentialsStore.status(organizer.id)).authenticated)
      return send(res, 401, { error: 'Connecta primer el compte de Spotify', code: 'spotify_auth_required' });
    return send(res, 201, playlistSummary(await loadSpotifyPlaylist((await body(req)).url, organizer.id)));
  }
  return false;
}
module.exports = { handle };
