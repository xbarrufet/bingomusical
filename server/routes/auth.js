const { send, body } = require('../response');
const { authConfig, authenticateOrganizer } = require('../auth/organizer-auth');
const { supabasePublishableKey } = require('../db/supabase');

async function handle(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean);
  if (req.method === 'GET' && parts[2] === 'config') return send(res, 200, authConfig());
  if (req.method === 'GET' && parts[2] === 'me') {
    const user = await authenticateOrganizer(req);
    return send(res, 200, user ? { authenticated: true, user: { id: user.id, email: user.email, displayName: user.user_metadata?.display_name || user.email } } : { authenticated: false });
  }
  if (req.method === 'POST' && (parts[2] === 'login' || parts[2] === 'signup')) {
    const config = authConfig();
    if (!config.configured) return send(res, 503, { error: 'Falta configurar Supabase Auth' });
    const data = await body(req);
    if (!data.email || !data.password) return send(res, 400, { error: 'Introdueix correu i contrasenya' });
    const endpoint = parts[2] === 'login' ? '/auth/v1/token?grant_type=password' : '/auth/v1/signup';
    const response = await fetch(`${config.url}${endpoint}`, { method: 'POST', headers: { apikey: supabasePublishableKey, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: String(data.email).trim(), password: String(data.password), data: { display_name: String(data.displayName || '').trim() } }) });
    const raw = await response.text();
    let result = {};
    try { result = raw ? JSON.parse(raw) : {}; } catch { result = {}; }
    if (!response.ok) return send(res, response.status === 400 ? 400 : 502, { error: result.msg || result.error_description || result.message || 'No s’ha pogut autenticar' });
    return send(res, 200, result);
  }
  return false;
}

module.exports = { handle };
