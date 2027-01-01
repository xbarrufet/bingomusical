// FAÇANA de les sessions de Smart TV: Supabase si està configurat, la de memòria si no.
const { supabaseConfigured } = require('./supabase');
const { CODE_ALPHABET, CODE_LENGTH, PENDING_TTL_MS } = require('./tv-sessions-common');
const impl = supabaseConfigured ? require('./tv-sessions-supabase') : require('./tv-sessions-memory');

module.exports = {
  CODE_ALPHABET,
  CODE_LENGTH,
  PENDING_TTL_MS,
  createTvSession: impl.createTvSession,
  getTvSession: impl.getTvSession,
  pairTvSession: impl.pairTvSession,
  deleteTvSession: impl.deleteTvSession
};
