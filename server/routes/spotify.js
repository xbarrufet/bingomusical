const crypto = require('crypto');
const { port } = require('../db/supabase');
const { spotifyScopes, authenticateOrganizer } = require('../auth/organizer-auth');
const { allPlaylists } = require('../services/playlist-service');
const { syncSpotifyPlaylist, listSpotifyPlaylists, spotifyStatus, spotifyOAuthState, saveSpotifyCredentials, deleteSpotifyCredentials } = require('../services/spotify-service');
const { body, send } = require('../response');

async function handle(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean);
  if (req.method === 'GET' && parts[2] === 'status') {
    const organizer = await authenticateOrganizer(req);
    return send(res, 200, await spotifyStatus(organizer?.id));
  }
  if (req.method === 'GET' && parts[2] === 'playlists') {
    const organizer = await authenticateOrganizer(req);
    if (!organizer) return send(res, 401, { error: 'Cal iniciar sessió com a organitzador', code: 'organizer_auth_required' });
    return send(res, 200, await listSpotifyPlaylists(organizer.id));
  }
  if (parts[2] === 'credentials' && (req.method === 'PUT' || req.method === 'DELETE')) {
    const organizer = await authenticateOrganizer(req);
    if (!organizer) return send(res, 401, { error: 'Cal iniciar sessió com a organitzador', code: 'organizer_auth_required' });
    try {
      if (req.method === 'DELETE') return send(res, 200, await deleteSpotifyCredentials(organizer.id));
      return send(res, 200, await saveSpotifyCredentials(organizer.id, await body(req)));
    } catch (error) { return send(res, error.status || 400, { error: error.message }); }
  }
  if ((req.method === 'GET' || req.method === 'POST') && parts[2] === 'login') {
    const organizer = await authenticateOrganizer(req);
    if (!organizer) return send(res, 401, { error: 'Cal iniciar sessió com a organitzador', code: 'organizer_auth_required' });
    const status = await spotifyStatus(organizer.id);
    if (!status.configured) return send(res, 503, { error: 'Configura primer les credencials de Spotify (Client ID i Client Secret) per connectar el teu compte.', code: 'spotify_not_configured' });
    const data = req.method === 'POST' ? await body(req) : {};
    const returnTo = data.returnTo || url.searchParams.get('returnTo') || '/';
    const query = new URLSearchParams({ client_id: status.clientId, response_type: 'code', redirect_uri: process.env.SPOTIFY_REDIRECT_URI || `http://127.0.0.1:${port}/api/spotify/callback`, scope: spotifyScopes, state: spotifyOAuthState(organizer.id, returnTo), show_dialog: 'true' });
    const location = `https://accounts.spotify.com/authorize?${query}`;
    if (req.method === 'POST') return send(res, 200, { url: location });
    res.writeHead(302, { Location: location }); res.end(); return true;
  }
  if (req.method === 'POST' && parts[2] === 'sync-playlist') {
    const organizer = await authenticateOrganizer(req);
    if (!organizer) return send(res, 401, { error: 'Cal iniciar sessió com a organitzador', code: 'organizer_auth_required' });
    const data = await body(req);
    const playlist = allPlaylists().find(item => item.id === String(data.playlistId || ''));
    if (!playlist) return send(res, 400, { error: 'Playlist no trobada' });
    return send(res, 200, await syncSpotifyPlaylist(playlist, organizer.id));
  }
  return false;
}
module.exports = { handle };
