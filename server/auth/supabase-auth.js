const { supabase, supabaseConfigured, supabasePublishableKey } = require('../db/supabase');
const { send } = require('../response');
const log = require('../logger');

function bearerToken(req) {
  const value = req.headers?.authorization || '';
  return value.startsWith('Bearer ') ? value.slice(7).trim() : null;
}

async function authenticateOrganizer(req) {
  if (process.env.NODE_ENV === 'test' && process.env.BINGO_TEST_AUTH_BYPASS === '1') return { id: null, testBypass: true };
  const token = bearerToken(req);
  if (!token || !supabaseConfigured) return null;
  const result = await supabase.auth.getUser(token);
  if (result.error || !result.data?.user) {
    log.warn('auth.token_rejected', { reason: result.error?.message || 'no_user' });
    return null;
  }
  const user = result.data.user;
  const profile = await supabase
    .from('organizers')
    .upsert({ id: user.id, display_name: user.user_metadata?.display_name || user.email || 'Organitzador' }, { onConflict: 'id' });
  if (profile.error) throw profile.error;
  return user;
}

// Retorna l'organitzador o respon 401/403 i retorna null. Si es passa `game`, ha de ser-ne el propietari.
async function requireOrganizer(req, res, game) {
  const user = await authenticateOrganizer(req);
  if (!user) {
    log.warn('auth.unauthorized', { ...(game ? { gameId: game.id } : {}) });
    send(res, 401, { error: 'Cal iniciar sessió com a organitzador', code: 'organizer_auth_required' });
    return null;
  }
  if (!user.testBypass && game && game.hostId !== user.id) {
    log.warn('auth.forbidden', { gameId: game.id, organizerId: user.id });
    send(res, 403, { error: 'No tens permisos sobre aquesta partida' });
    return null;
  }
  return user;
}

function authConfig() {
  return {
    configured: Boolean(process.env.SUPABASE_URL && supabasePublishableKey),
    url: process.env.SUPABASE_URL || null,
    publishableKey: supabasePublishableKey || null
  };
}

module.exports = { bearerToken, authenticateOrganizer, requireOrganizer, authConfig };
