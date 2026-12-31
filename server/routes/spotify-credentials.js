// COSTURA SUBSTITUÏBLE: edició de credencials de Spotify (només versions amb credencials per organitzador).
const { body, send, logRouteError } = require('../response');
const { requireOrganizer } = require('../auth/organizer-auth');
const credentialsStore = require('../spotify/credentials');
const { validateSpotifyCredentials } = require('../services/spotify-service');

async function handle(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean);
  if (parts[2] !== 'credentials' || (req.method !== 'PUT' && req.method !== 'DELETE')) return false;
  const organizer = await requireOrganizer(req, res);
  if (!organizer) return true;
  try {
    if (req.method === 'DELETE') return send(res, 200, await credentialsStore.deleteCredentials(organizer.id));
    return send(res, 200, await credentialsStore.saveCredentials(organizer.id, await body(req), validateSpotifyCredentials));
  } catch (error) {
    logRouteError(error, error.status || 400);
    return send(res, error.status || 400, { error: error.message });
  }
}
module.exports = { handle };
