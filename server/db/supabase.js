const fs = require('fs');
const path = require('path');

function loadEnvFile() {
  const envPath = ['.env', 'config.env'].map(file => path.join(__dirname, '..', '..', file)).find(file => fs.existsSync(file));
  if (!envPath) return;
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match || match[1] in process.env) continue;
    process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}
loadEnvFile();

const publicDir = path.join(__dirname, '..', '..', 'public');
const port = Number(process.env.PORT || 3000);
const playlistsDir = path.join(publicDir, 'playlists');
const games = new Map();
const groups = new Map();
const importedPlaylists = new Map();

const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
const supabasePublishableKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
let supabase = null;
if (process.env.SUPABASE_URL && supabaseSecretKey) {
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
  publicDir,
  playlistsDir,
  port,
  games,
  groups,
  importedPlaylists,
  supabase,
  supabasePublishableKey,
  supabaseSecretKey,
  supabaseConfigured: Boolean(supabase)
};
