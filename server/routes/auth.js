const { send } = require('../response');
const { authConfig, authenticateOrganizer } = require('../auth/organizer-auth');

async function handle(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean);
  if (req.method === 'GET' && parts[2] === 'config') return send(res, 200, authConfig());
  if (req.method === 'GET' && parts[2] === 'me') {
    const user = await authenticateOrganizer(req);
    return send(
      res,
      200,
      user
        ? { authenticated: true, user: { id: user.id, email: user.email, displayName: user.user_metadata?.display_name || user.email } }
        : { authenticated: false }
    );
  }
  return false;
}

module.exports = { handle };
