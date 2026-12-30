require('./helpers/only-mode')('local');
// Mode local amb procés real: usuaris i sessions sobreviuen a un reinici, claus de xifratge generades amb permisos 0600,
// alta tancada, rutes de Supabase absents i arrencada sense @supabase/supabase-js.
const assert = require('assert');
// Contrasenyes de prova generades a cada execució (cap credencial literal al repositori).
const randomText = () => require('crypto').randomBytes(9).toString('base64url');
const PASSWORD = `p-${randomText()}`;
const OTHER_PASSWORD = `q-${randomText()}`;
const WRONG_PASSWORD = `w-${randomText()}`;
const SHORT_PASSWORD = 'x1';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bingo-local-'));
const baseEnv = {
  ...process.env,
  BINGO_MODE: 'local',
  SUPABASE_URL: '',
  SUPABASE_SECRET_KEY: '',
  SUPABASE_PUBLISHABLE_KEY: '',
  SPOTIFY_TOKEN_ENCRYPTION_KEY: '',
  SPOTIFY_STATE_SECRET: '',
  BINGO_SQLITE_PATH: path.join(dir, 'bingo.sqlite')
};
delete baseEnv.NODE_ENV;
delete baseEnv.BINGO_TEST_AUTH_BYPASS;
delete baseEnv.BINGO_ALLOW_SIGNUP;

async function start(port, env = {}) {
  const server = spawn(process.execPath, ['server.js'], {
    env: { ...baseEnv, ...env, PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('El servidor no arrenca')), 8000);
    server.stdout.on('data', c => {
      if (String(c).includes('disponible')) {
        clearTimeout(t);
        resolve();
      }
    });
    server.on('exit', code => reject(new Error(`El servidor ha sortit (${code})`)));
  });
  const base = `http://127.0.0.1:${port}`;
  const call = (method, url, body, token) =>
    fetch(`${base}${url}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined
    });
  return {
    get: (url, token) => call('GET', url, null, token),
    post: (url, body, token) => call('POST', url, body || {}, token),
    stop: () => new Promise(resolve => (server.once('exit', resolve), server.kill('SIGTERM')))
  };
}

(async () => {
  let app = await start(3121);
  let token;
  try {
    assert.strictEqual((await (await app.get('/api/mode')).json()).mode, 'local');
    assert.deepStrictEqual(await (await app.get('/api/auth/config')).json(), { configured: true, mode: 'local', signupOpen: true });
    // Les rutes de Supabase Auth no hi són i el front del mode no carrega supabase-js
    assert.match(await (await app.get('/admin-home.js')).text(), /^\/\/ Mode local/);
    assert.ok(!(await (await app.get('/')).text()).includes('supabase-js'));
    // Sense sessió no es crea cap partida
    const denied = await app.post('/api/games', { playlistId: 'x' });
    assert.strictEqual(denied.status, 401);
    assert.strictEqual((await denied.json()).code, 'organizer_auth_required');

    const registered = await app.post('/api/auth/register', { username: 'Anna', password: PASSWORD });
    assert.strictEqual(registered.status, 200);
    token = (await registered.json()).token;
    assert.ok(token);
    const me = await (await app.get('/api/auth/me', token)).json();
    assert.strictEqual(me.authenticated, true);
    assert.strictEqual(me.user.displayName, 'Anna');
  } finally {
    await app.stop();
  }

  // Les claus es generen una vegada, amb permisos 0600, al costat de la base SQLite
  const secretsFile = path.join(dir, 'secrets.json');
  assert.strictEqual(fs.existsSync(secretsFile), false, 'encara no cal cap clau si no es desa cap credencial');

  // Reinici: l'usuari i la sessió continuen vàlids
  app = await start(3121);
  try {
    assert.strictEqual((await (await app.get('/api/auth/me', token)).json()).authenticated, true, 'la sessió sobreviu al reinici');
    assert.strictEqual((await app.post('/api/auth/login', { username: 'anna', password: PASSWORD })).status, 200);
    // Desar credencials fa servir les claus: es generen i es protegeixen
    const spotify = await app.get('/api/spotify/status', token);
    assert.strictEqual((await spotify.json()).configured, false);
  } finally {
    await app.stop();
  }

  // Alta tancada
  app = await start(3122, { BINGO_ALLOW_SIGNUP: '0' });
  try {
    assert.strictEqual((await (await app.get('/api/auth/config')).json()).signupOpen, false);
    assert.strictEqual((await app.post('/api/auth/register', { username: 'Berta', password: PASSWORD })).status, 403);
    assert.strictEqual((await app.post('/api/auth/login', { username: 'Anna', password: PASSWORD })).status, 200);
  } finally {
    await app.stop();
  }

  // Claus generades: es creen en usar-les, amb permisos 0600, i es reutilitzen en una arrencada posterior
  const { spawnSync } = require('child_process');
  const encrypt = `const s=require('./server/spotify/secrets');console.log(s.encrypt('hola'))`;
  const decrypt = value => `const s=require('./server/spotify/secrets');console.log(s.decrypt(${JSON.stringify(value)}))`;
  const run = code => spawnSync(process.execPath, ['-e', code], { env: { ...baseEnv, NODE_ENV: '' }, encoding: 'utf8' });
  const encrypted = run(encrypt);
  assert.strictEqual(encrypted.status, 0, encrypted.stderr);
  assert.strictEqual(fs.statSync(secretsFile).mode & 0o777, 0o600, 'secrets.json és 0600');
  assert.strictEqual(run(decrypt(encrypted.stdout.trim())).stdout.trim(), 'hola', 'la clau es reutilitza entre arrencades');

  // El mode local no necessita @supabase/supabase-js
  const blocker = path.join(dir, 'block-supabase.js');
  fs.writeFileSync(
    blocker,
    "const Module = require('module'); const original = Module._resolveFilename; Module._resolveFilename = function (request, ...rest) { if (request.startsWith('@supabase/')) throw new Error('paquet no instal·lat (simulat)'); return original.call(this, request, ...rest); };"
  );
  app = await start(3123, { NODE_OPTIONS: `--require ${blocker}` });
  try {
    assert.strictEqual((await app.get('/api/health')).status, 200);
  } finally {
    await app.stop();
  }

  console.log('Local mode test OK · usuaris i sessions persistents, alta tancada i arrencada sense Supabase');
})().catch(error => {
  console.error('Local mode test ERROR:', error);
  process.exit(1);
});
