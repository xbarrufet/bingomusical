// Selecció del mode: explícit, per defecte i valor invàlid; i GET /api/mode.
const assert = require('assert');
const { spawn, spawnSync } = require('child_process');
const { resolveMode } = require('../server/mode');

assert.strictEqual(resolveMode({ BINGO_MODE: 'local', SUPABASE_URL: 'https://x.supabase.co' }), 'local');
assert.strictEqual(resolveMode({ BINGO_MODE: 'simple', SUPABASE_URL: 'https://x.supabase.co' }), 'local', 'simple és un àlies de local');
assert.strictEqual(resolveMode({ BINGO_MODE: 'SUPABASE' }), 'supabase');
assert.strictEqual(resolveMode({ SUPABASE_URL: 'https://x.supabase.co' }), 'supabase');
assert.strictEqual(resolveMode({}), 'local');
assert.throws(() => resolveMode({ BINGO_MODE: 'altre' }), /local, supabase/);

// L'arrencada falla amb un valor invàlid.
const bad = spawnSync(process.execPath, ['server.js'], {
  env: { ...process.env, BINGO_MODE: 'altre', SUPABASE_URL: '', PORT: '3141' },
  encoding: 'utf8',
  timeout: 8000
});
assert.notStrictEqual(bad.status, 0);
assert.match(bad.stderr, /local, supabase/);

async function modeOf(value) {
  const port = { local: 3142, simple: 3144 }[value] || 3143;
  const server = spawn(process.execPath, ['server.js'], {
    env: { ...process.env, BINGO_MODE: value, SUPABASE_URL: '', PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  try {
    await new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('no arrenca')), 8000);
      server.stdout.on('data', c => {
        if (String(c).includes('disponible')) {
          clearTimeout(t);
          resolve();
        }
      });
      server.on('exit', code => reject(new Error(`sortida ${code}`)));
    });
    return (await (await fetch(`http://127.0.0.1:${port}/api/mode`)).json()).mode;
  } finally {
    server.kill();
  }
}
(async () => {
  assert.strictEqual(await modeOf('local'), 'local');
  assert.strictEqual(await modeOf('simple'), 'local');
  console.log('Mode test OK · selecció, per defecte, invàlid i /api/mode');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
