// Mode de funcionament: 'simple' (un organitzador, sense BD ni login) o 'supabase'.
// Es resol una sola vegada en carregar; les costures el consulten, el codi compartit no.
require('./state'); // carrega .env abans de llegir BINGO_MODE
const MODES = ['simple', 'supabase'];

function resolveMode(env = process.env) {
  const requested = String(env.BINGO_MODE || '')
    .trim()
    .toLowerCase();
  if (!requested) return env.SUPABASE_URL ? 'supabase' : 'simple';
  if (!MODES.includes(requested)) throw new Error(`BINGO_MODE invàlid: "${env.BINGO_MODE}". Valors permesos: ${MODES.join(', ')}`);
  return requested;
}

const mode = resolveMode();
module.exports = { mode, isSimple: mode === 'simple', isSupabase: mode === 'supabase', resolveMode, MODES };
