// Executa els tests d'un mode: `node scripts/run-tests.js simple|supabase|all`.
// Els tests que arrenquen el servidor reben l'entorn de Supabase buit perquè no toquin cap base de dades real.
const { spawnSync } = require('child_process');

const blankSupabase = { SUPABASE_URL: '', SUPABASE_SECRET_KEY: '', SUPABASE_SERVICE_ROLE_KEY: '', SUPABASE_PUBLISHABLE_KEY: '', SUPABASE_ANON_KEY: '' };
const suites = {
  simple: [['mode', {}], ['simple-mode', {}], ['lrclib-client', {}], ['lyrics-limits', {}], ['lyrics-prefetch', {}], ['lrclib-integration', {}], ['hitster-screen', {}], ['hitster-bso-domain', {}], ['hitster-round-completion', {}], ['tv-sessions', blankSupabase], ['smarttv', blankSupabase], ['smoke', blankSupabase], ['wizard-config', blankSupabase], ['finished-game', blankSupabase], ['discovery', blankSupabase], ['karaoke', blankSupabase], ['device', blankSupabase], ['playlist-limits', blankSupabase], ['late-join', blankSupabase], ['lyrics', blankSupabase]],
  supabase: [['mode', {}], ['lrclib-client', {}], ['lyrics-limits', {}], ['lyrics-prefetch', {}], ['lrclib-integration', {}], ['tv-sessions', blankSupabase], ['smarttv', blankSupabase], ['smoke', blankSupabase], ['wizard-config', blankSupabase], ['finished-game', blankSupabase], ['discovery', blankSupabase], ['karaoke', blankSupabase], ['device', blankSupabase], ['late-join', blankSupabase], ['lyrics', blankSupabase], ['persistence', {}], ['auth', {}], ['spotify-credentials', {}], ['spotify-secrets', {}], ['spotify-playback', {}]]
};

const requested = process.argv[2] || 'all';
const modes = requested === 'all' ? ['simple', 'supabase'] : [requested];
if (modes.some(mode => !suites[mode])) { console.error('Ús: node scripts/run-tests.js simple|supabase|all'); process.exit(2); }
let failures = 0;
for (const mode of modes) {
  for (const [name, extra] of suites[mode]) {
    const file = `scripts/${name}-test.js`;
    const result = spawnSync(process.execPath, [file], { env: { ...process.env, BINGO_MODE: mode, ...extra }, encoding: 'utf8' });
    const last = `${result.stdout}${result.stderr}`.trim().split('\n').pop();
    console.log(`${result.status === 0 ? 'OK  ' : 'FAIL'} [${mode}] ${name}: ${last}`);
    if (result.status !== 0) failures++;
  }
}
process.exit(failures ? 1 : 0);
