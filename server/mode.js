// Mode de funcionament: 'local' (SQLite i usuaris propis; 'simple' n'és un àlies temporal) o 'supabase'.
// Es resol una sola vegada en carregar; les costures el consulten, el codi compartit no.
require('./state'); // carrega .env abans de llegir BINGO_MODE
const MODES = ['local', 'supabase'];
const ALIASES = { simple: 'local' };

function resolveMode(env = process.env) {
  const requested = String(env.BINGO_MODE || '')
    .trim()
    .toLowerCase();
  if (!requested) return env.SUPABASE_URL ? 'supabase' : 'local';
  const resolved = ALIASES[requested] || requested;
  if (!MODES.includes(resolved))
    throw new Error(`BINGO_MODE invàlid: "${env.BINGO_MODE}". Valors permesos: ${MODES.join(', ')} (simple és un àlies de local)`);
  return resolved;
}

const mode = resolveMode();
module.exports = { mode, isLocal: mode === 'local', isSupabase: mode === 'supabase', resolveMode, MODES };
