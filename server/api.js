const { port } = require('./state');
const { send } = require('./response');
const { mode, isSupabase } = require('./mode');
const { localIp } = require('./services/game-service');
const { handle: handleGroups } = require('./routes/groups');
const { handle: handleGames } = require('./routes/games');
const { handle: handleTv } = require('./routes/tv');
const { handle: handlePlaylists } = require('./routes/playlists');
const { handle: handleSpotify } = require('./routes/spotify');
const { handle: handleHitsterSoundtracks } = require('./routes/hitster-soundtracks');
const { handle: handleHitsterMusic } = require('./routes/hitster-music');
// Només existeixen en mode supabase (credencials per organitzador i configuració d'auth).
const { handle: handleSpotifyCredentials } = isSupabase ? require('./routes/spotify-credentials') : {};
const { handle: handleAuth } = isSupabase ? require('./routes/auth') : {};

async function api(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean);
  if (parts[0] !== 'api') return false;
  if (req.method === 'GET' && parts[1] === 'health')
    return send(
      res,
      200,
      {
        ok: true,
        service: 'bingo-musical',
        environment: process.env.VERCEL_ENV || 'local',
        commit: process.env.VERCEL_GIT_COMMIT_SHA || null,
        timestamp: new Date().toISOString()
      },
      { 'Cache-Control': 'no-store' }
    );
  if (req.method === 'GET' && parts[1] === 'mode') return send(res, 200, { mode }, { 'Cache-Control': 'no-store' });
  if (req.method === 'GET' && parts[1] === 'network') return send(res, 200, { ip: localIp(), origin: `http://${localIp()}:${port}` });
  if (parts[1] === 'auth' && handleAuth) await handleAuth(req, res, url);
  if (res.headersSent) return true;
  if (parts[1] === 'groups') await handleGroups(req, res, url);
  if (res.headersSent) return true;
  if (parts[1] === 'games') await handleGames(req, res, url);
  if (res.headersSent) return true;
  if (parts[1] === 'tv') await handleTv(req, res, url);
  if (res.headersSent) return true;
  if (parts[1] === 'playlists') await handlePlaylists(req, res, url);
  if (res.headersSent) return true;
  if (parts[1] === 'hitster' && parts[2] === 'soundtracks') await handleHitsterSoundtracks(req, res, url);
  if (res.headersSent) return true;
  if (parts[1] === 'hitster' && parts[2] === 'music') await handleHitsterMusic(req, res, url);
  if (res.headersSent) return true;
  if (parts[1] === 'spotify' && handleSpotifyCredentials) await handleSpotifyCredentials(req, res, url);
  if (res.headersSent) return true;
  if (parts[1] === 'spotify') await handleSpotify(req, res, url);
  if (res.headersSent) return true;
  return send(res, 404, { error: 'Ruta no trobada' });
}

module.exports = { api };
