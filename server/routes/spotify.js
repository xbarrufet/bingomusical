const { authenticateOrganizer, requireOrganizer } = require('../auth/organizer-auth');
const { spotifyScopes, spotifyRedirectUri } = require('../spotify/config');
const credentialsStore = require('../spotify/credentials');
const { allPlaylists } = require('../services/playlist-service');
const { syncSpotifyPlaylist, listSpotifyPlaylists, listSpotifyDevices } = require('../services/spotify-service');
const { body, send } = require('../response');
const { getGame, playlistLimitsFor } = require('../games-catalog');

async function handle(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean);
  if (req.method === 'GET' && parts[2] === 'status') {
    const organizer = await authenticateOrganizer(req);
    return send(res, 200, await credentialsStore.status(organizer?.id));
  }
  if (req.method === 'GET' && parts[2] === 'playlists') {
    const organizer = await requireOrganizer(req, res);
    if (!organizer) return true;
    // El rang de mida és del joc: sense `gameType` es comporta com el Bingo.
    const gameType = url.searchParams.get('gameType') || 'bingo';
    if (!getGame(gameType)) return send(res, 400, { error: `Joc desconegut: ${gameType}` });
    return send(
      res,
      200,
      await listSpotifyPlaylists(organizer.id, url.searchParams.get('limits') === 'off' ? null : playlistLimitsFor(gameType))
    );
  }
  if (req.method === 'GET' && parts[2] === 'devices') {
    const organizer = await requireOrganizer(req, res);
    if (!organizer) return true;
    if (!(await credentialsStore.status(organizer.id)).authenticated)
      return send(res, 401, { error: 'Connecta primer el compte de Spotify', code: 'spotify_auth_required' });
    return send(res, 200, await listSpotifyDevices(organizer.id), { 'Cache-Control': 'no-store' });
  }
  if ((req.method === 'GET' || req.method === 'POST') && parts[2] === 'login') {
    const organizer = await requireOrganizer(req, res);
    if (!organizer) return true;
    const status = await credentialsStore.status(organizer.id);
    if (!status.configured)
      return send(res, 503, {
        error: 'Configura primer les credencials de Spotify (Client ID i Client Secret) per connectar el teu compte.',
        code: 'spotify_not_configured'
      });
    const data = req.method === 'POST' ? await body(req) : {};
    const returnTo = data.returnTo || url.searchParams.get('returnTo') || '/';
    const query = new URLSearchParams({
      client_id: status.clientId,
      response_type: 'code',
      redirect_uri: spotifyRedirectUri(),
      scope: spotifyScopes,
      state: credentialsStore.createOAuthState(organizer.id, returnTo),
      show_dialog: 'true'
    });
    const location = `https://accounts.spotify.com/authorize?${query}`;
    if (req.method === 'POST') return send(res, 200, { url: location });
    res.writeHead(302, { Location: location });
    res.end();
    return true;
  }
  if (req.method === 'POST' && parts[2] === 'sync-playlist') {
    const organizer = await requireOrganizer(req, res);
    if (!organizer) return true;
    const data = await body(req);
    const playlist = allPlaylists().find(item => item.id === String(data.playlistId || ''));
    if (!playlist) return send(res, 400, { error: 'Playlist no trobada' });
    return send(res, 200, await syncSpotifyPlaylist(playlist, organizer.id));
  }
  return false;
}
module.exports = { handle };
