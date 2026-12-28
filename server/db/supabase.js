// COSTURA SUBSTITUÏBLE: client de Supabase. L'entorn i l'estat en memòria viuen a ../state.js.
require('../state');
const { isSupabase } = require('../mode');

const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
const supabasePublishableKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
let supabase = null;
// En mode simple no hi ha client: així tot l'estat cau a memòria i no es carrega @supabase/supabase-js.
if (isSupabase && process.env.SUPABASE_URL && supabaseSecretKey) {
  try {
    const { createClient } = require('@supabase/supabase-js');
    supabase = createClient(process.env.SUPABASE_URL, supabaseSecretKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'production') throw error;
  }
}

module.exports = {
  supabase,
  supabasePublishableKey,
  supabaseSecretKey,
  supabaseConfigured: Boolean(supabase)
};
