const { supabase, supabaseConfigured, supabasePublishableKey } = require('../db/supabase');

const spotifyScopes = 'streaming user-read-playback-state user-modify-playback-state playlist-read-private playlist-read-collaborative playlist-modify-public playlist-modify-private';

function spotifyConfigured() { return Boolean(process.env.SPOTIFY_CLIENT_ID && process.env.SPOTIFY_CLIENT_SECRET); }

function bearerToken(req) {
  const value = req.headers?.authorization || '';
  return value.startsWith('Bearer ') ? value.slice(7).trim() : null;
}

async function authenticateOrganizer(req) {
  if (process.env.NODE_ENV === 'test' && process.env.BINGO_TEST_AUTH_BYPASS === '1') return { id: null, testBypass: true };
  const token = bearerToken(req);
  if (!token || !supabaseConfigured) return null;
  const result = await supabase.auth.getUser(token);
  if (result.error || !result.data?.user) return null;
  const user = result.data.user;
  const profile = await supabase.from('organizers').upsert({ id: user.id, display_name: user.user_metadata?.display_name || user.email || 'Organitzador' }, { onConflict: 'id' });
  if (profile.error) throw profile.error;
  return user;
}

function authConfig() {
  return { configured: Boolean(process.env.SUPABASE_URL && supabasePublishableKey), url: process.env.SUPABASE_URL || null, publishableKey: supabasePublishableKey || null };
}

module.exports = { spotifyScopes, spotifyConfigured, bearerToken, authenticateOrganizer, authConfig };
