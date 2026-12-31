const { send, body, logRouteError } = require('../response');
const { isLocal } = require('../mode');
const { authConfig, authenticateOrganizer } = require('../auth/organizer-auth');
// register/login/logout només existeixen en mode local (en supabase els gestiona Supabase Auth).
const localAuth = isLocal ? require('../auth/local-auth') : null;

const publicUser = user => ({ id: user.id, email: user.email, displayName: user.user_metadata?.display_name || user.email });

async function handle(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean);
  if (req.method === 'GET' && parts[2] === 'config') return send(res, 200, authConfig(), { 'Cache-Control': 'no-store' });
  if (req.method === 'GET' && parts[2] === 'me') {
    const user = await authenticateOrganizer(req);
    return send(res, 200, user ? { authenticated: true, user: publicUser(user) } : { authenticated: false });
  }
  if (localAuth && req.method === 'POST' && ['register', 'login', 'logout'].includes(parts[2])) {
    try {
      if (parts[2] === 'logout') {
        localAuth.logout(req);
        return send(res, 200, { ok: true });
      }
      const data = await body(req);
      const result = parts[2] === 'register' ? localAuth.register(data) : localAuth.login(data, req.socket?.remoteAddress);
      return send(res, 200, { token: result.token, user: publicUser(result.user) }, { 'Cache-Control': 'no-store' });
    } catch (error) {
      logRouteError(error, error.status || 400);
      return send(res, error.status || 400, { error: error.message });
    }
  }
  return false;
}

module.exports = { handle };
