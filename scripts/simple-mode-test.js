require('./helpers/only-mode')('simple');
// Mode simple: organitzador únic sense login, Spotify per entorn, token en fitxer, state d'un sol ús,
// rutes del mode supabase absents i estat només en memòria.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const tokenFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'bingo-simple-')), 'spotify-token.json');
const baseEnv = {
  ...process.env,
  BINGO_MODE: 'simple',
  SUPABASE_URL: '',
  SUPABASE_SECRET_KEY: '',
  SUPABASE_PUBLISHABLE_KEY: '',
  SPOTIFY_TOKEN_FILE: tokenFile,
  SPOTIFY_REFRESH_TOKEN: '',
  SPOTIFY_CLIENT_ID: '',
  SPOTIFY_CLIENT_SECRET: ''
};
delete baseEnv.NODE_ENV;
delete baseEnv.BINGO_TEST_AUTH_BYPASS;
const json = body => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

async function start(port, env) {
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
  return {
    server,
    get: path => fetch(`${base}${path}`, { redirect: 'manual' }),
    post: (path, body) => fetch(`${base}${path}`, json(body || {})),
    stop: () => server.kill()
  };
}

(async () => {
  // 1. Mode i rutes del mode supabase absents
  let app = await start(3121, {});
  try {
    assert.strictEqual((await (await app.get('/api/mode')).json()).mode, 'simple');
    assert.strictEqual((await app.get('/api/auth/config')).status, 404);
    assert.strictEqual(
      (
        await fetch('http://127.0.0.1:3121/api/spotify/credentials', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: '{}'
        })
      ).status,
      404
    );
    assert.strictEqual((await fetch('http://127.0.0.1:3121/api/spotify/credentials', { method: 'DELETE' })).status, 404);

    // Spotify sense configurar
    let status = await (await app.get('/api/spotify/status')).json();
    assert.deepStrictEqual([status.configured, status.authenticated, status.clientId], [false, false, null]);
    assert.deepStrictEqual(status.missing, ['SPOTIFY_CLIENT_ID', 'SPOTIFY_CLIENT_SECRET']);
    // El front del mode simple es serveix com a /admin-home.js i no carrega supabase-js
    assert.match(await (await app.get('/admin-home.js')).text(), /^\/\/ Mode simple/);
    assert.ok(!(await (await app.get('/')).text()).includes('supabase-js'));
    const login = await app.post('/api/spotify/login');
    assert.strictEqual(login.status, 503);
    assert.strictEqual((await login.json()).code, 'spotify_not_configured');

    // Organitzador únic: es crea i es controla una partida sense cap capçalera d'autenticació
    const playlists = await (await app.get('/api/playlists')).json();
    const playlist = playlists.find(item => item.songCount >= 25);
    const created = await app.post('/api/games', { playlistId: playlist.id, players: ['Prova'] });
    assert.strictEqual(created.status, 201);
    const game = await created.json();
    assert.strictEqual((await app.get(`/api/games/${game.id}`)).status, 200);
    const join = await app.post(`/api/games/${game.id}/join`, { playerId: 'p1' });
    assert.strictEqual(join.status, 200);
    const offset = await app.post(`/api/games/${game.id}/lyrics/offset`, { offsetMs: 500 });
    assert.strictEqual(offset.status, 200, 'accions d’organitzador sense sessió');
    const open = await (await app.get('/api/games')).json();
    assert.ok(
      open.games.some(item => item.id === game.id),
      'la partida apareix com a oberta'
    );
    assert.strictEqual((await app.post(`/api/games/${game.id}/close`)).status, 200);
    assert.ok(!(await (await app.get('/api/games')).json()).games.some(item => item.id === game.id), 'tancada: no apareix a cap llistat');

    // Partida viva i reinici: desapareix
    const second = await (await app.post('/api/games', { playlistId: playlist.id, players: ['Prova'] })).json();
    app.stop();
    await new Promise(resolve => setTimeout(resolve, 300));
    app = await start(3121, {});
    assert.strictEqual((await app.get(`/api/games/${second.id}?view=player`)).status, 404, 'el reinici esborra les partides');

    // State desconegut al callback
    const unknown = await app.get('/api/spotify/callback?state=inventat&code=abc');
    assert.strictEqual(unknown.status, 400);
  } finally {
    app.stop();
  }

  // 1b. El mode simple no necessita @supabase/supabase-js: si fer-ne require falla, el servidor arrenca igualment
  const blocker = path.join(path.dirname(tokenFile), 'block-supabase.js');
  fs.writeFileSync(
    blocker,
    "const Module = require('module'); const original = Module._resolveFilename; Module._resolveFilename = function (request, ...rest) { if (request.startsWith('@supabase/')) throw new Error('paquet no instal·lat (simulat)'); return original.call(this, request, ...rest); };"
  );
  app = await start(3123, { NODE_OPTIONS: `--require ${blocker}` });
  try {
    assert.strictEqual((await app.get('/api/health')).status, 200);
  } finally {
    app.stop();
  }

  // 2. Spotify configurat per entorn: l'estat no filtra el secret i el login genera una URL amb un state
  app = await start(3122, {
    SPOTIFY_CLIENT_ID: 'client-prova',
    SPOTIFY_CLIENT_SECRET: 'secret-molt-secret',
    SPOTIFY_REDIRECT_URI: 'http://127.0.0.1:3122/api/spotify/callback'
  });
  try {
    const raw = await (await app.get('/api/spotify/status')).text();
    const status = JSON.parse(raw);
    assert.deepStrictEqual([status.configured, status.authenticated, status.clientId], [true, false, 'client-prova']);
    assert.ok(!raw.includes('secret-molt-secret'));
    assert.ok(status.redirectUri.endsWith('/api/spotify/callback'));
    const login = await (await app.post('/api/spotify/login', { returnTo: '/' })).json();
    const url = new URL(login.url);
    assert.strictEqual(url.searchParams.get('client_id'), 'client-prova');
    assert.ok(url.searchParams.get('state'));
    assert.ok(!login.url.includes('secret-molt-secret'));
  } finally {
    app.stop();
  }

  // 3. Credencials: token en fitxer, SPOTIFY_REFRESH_TOKEN, permisos i state d'un sol ús (en procés)
  Object.assign(process.env, baseEnv, { SPOTIFY_CLIENT_ID: 'c', SPOTIFY_CLIENT_SECRET: 's' });
  const modulePath = require.resolve('../server/spotify/credentials-simple');
  const fresh = () => {
    delete require.cache[modulePath];
    return require(modulePath);
  };
  let store = fresh();
  assert.strictEqual((await store.status()).authenticated, false);
  await assert.rejects(() => store.getRefreshToken(), /Connecta primer/);
  await store.saveConnection('organizer', 'refresh-1');
  assert.strictEqual(fs.statSync(tokenFile).mode & 0o777, 0o600, 'el fitxer és 0600');
  store = fresh(); // simula un reinici
  assert.strictEqual((await store.status()).authenticated, true);
  assert.strictEqual(await store.getRefreshToken(), 'refresh-1');
  await store.rotateRefreshToken('organizer', 'refresh-2');
  assert.strictEqual(await fresh().getRefreshToken(), 'refresh-2');
  assert.deepStrictEqual(await store.getCredentials(), { clientId: 'c', clientSecret: 's' });
  fs.unlinkSync(tokenFile);
  assert.strictEqual((await fresh().status()).authenticated, false);
  process.env.SPOTIFY_REFRESH_TOKEN = 'des-de-lentorn';
  store = fresh();
  assert.strictEqual(await store.getRefreshToken(), 'des-de-lentorn');
  assert.strictEqual((await store.status()).authenticated, true);
  assert.ok(!fs.existsSync(tokenFile));
  assert.throws(() => store.saveCredentials(), /entorn/);
  assert.throws(() => store.deleteCredentials(), /entorn/);

  // State d'un sol ús i caducitat
  const state = store.createOAuthState('organizer', '/admin');
  assert.deepStrictEqual(store.consumeOAuthState(state), { ownerId: 'organizer', returnTo: '/admin' });
  assert.throws(() => store.consumeOAuthState(state), /invàlid/);
  assert.throws(() => store.consumeOAuthState('inventat'), /invàlid/);
  const realNow = Date.now;
  const expired = store.createOAuthState('organizer', '/');
  Date.now = () => realNow() + 11 * 60 * 1000;
  try {
    assert.throws(() => store.consumeOAuthState(expired), /caducat/);
  } finally {
    Date.now = realNow;
  }
  assert.strictEqual(
    store.consumeOAuthState(store.createOAuthState('organizer', 'https://extern')).returnTo,
    '/',
    'returnTo extern es descarta'
  );

  console.log('Simple mode test OK · organitzador únic, Spotify per entorn, token en fitxer, state d’un sol ús i memòria');
})().catch(error => {
  console.error('Simple mode test ERROR:', error);
  process.exit(1);
});
