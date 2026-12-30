require('./helpers/only-mode')('local');
// Comptes del mode local en procés: registre, login, sessions, límit d'intents, partides per propietari i
// credencials de Spotify xifrades i aïllades per usuari (Spotify simulat sobre `fetch`).
process.env.BINGO_MODE = 'local';
process.env.NODE_ENV = 'test';
delete process.env.BINGO_TEST_AUTH_BYPASS;
delete process.env.BINGO_ALLOW_SIGNUP;
for (const key of ['SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY'])
  process.env[key] = '';
process.env.SPOTIFY_TOKEN_ENCRYPTION_KEY = '';
process.env.SPOTIFY_STATE_SECRET = '';

const assert = require('assert');
// Contrasenyes de prova generades a cada execució (cap credencial literal al repositori).
const randomText = () => require('crypto').randomBytes(9).toString('base64url');
const PASSWORD = `p-${randomText()}`;
const OTHER_PASSWORD = `q-${randomText()}`;
const WRONG_PASSWORD = `w-${randomText()}`;
const SHORT_PASSWORD = 'x1';
const http = require('http');
const realFetch = global.fetch;
const reply = (status, data) => ({ ok: status < 400, status, text: async () => JSON.stringify(data), json: async () => data });
global.fetch = async (url, options) => {
  const target = new URL(String(url));
  if (target.hostname === 'accounts.spotify.com') {
    const params = new URLSearchParams(String(options.body));
    if (params.get('grant_type') === 'client_credentials') {
      const basic = Buffer.from((options.headers.Authorization || '').replace('Basic ', ''), 'base64').toString();
      return basic.endsWith(':dolent') ? reply(401, { error: 'invalid_client' }) : reply(200, { access_token: 'at', expires_in: 3600 });
    }
  }
  if (target.hostname === 'accounts.spotify.com' || target.hostname === 'api.spotify.com')
    return reply(200, { access_token: 'at', expires_in: 3600 });
  return realFetch(url, options);
};

const { handleHttpRequest } = require('../server/http');
const sqlite = require('../server/db/sqlite');
const credentials = require('../server/spotify/credentials');
const server = http.createServer(handleHttpRequest);

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, url, body, token) => {
    const response = await realFetch(`${base}${url}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined
    });
    const text = await response.text();
    return { status: response.status, data: text ? JSON.parse(text) : {}, text };
  };

  // Registre
  assert.strictEqual(
    (await call('POST', '/api/auth/register', { username: 'Anna', password: SHORT_PASSWORD })).status,
    400,
    'contrasenya curta'
  );
  assert.strictEqual((await call('POST', '/api/auth/register', { username: 'ab', password: PASSWORD })).status, 400, 'nom curt');
  const anna = await call('POST', '/api/auth/register', { username: 'Anna', password: PASSWORD });
  assert.strictEqual(anna.status, 200);
  assert.ok(!/password|hash|scrypt/i.test(anna.text), 'cap secret a la resposta');
  assert.strictEqual(
    (await call('POST', '/api/auth/register', { username: 'ANNA', password: PASSWORD })).status,
    409,
    'nom únic sense majúscules'
  );
  const berta = await call('POST', '/api/auth/register', { username: 'Berta', password: OTHER_PASSWORD });
  assert.strictEqual(berta.status, 200);
  const hash = sqlite.findUserByName('anna').passwordHash;
  assert.ok(hash.startsWith('scrypt$') && !hash.includes(PASSWORD));

  // Login, me, logout, caducitat
  assert.strictEqual((await call('POST', '/api/auth/login', { username: 'Anna', password: WRONG_PASSWORD })).status, 401);
  assert.strictEqual(
    (await call('POST', '/api/auth/login', { username: 'nadie', password: WRONG_PASSWORD })).data.error,
    (await call('POST', '/api/auth/login', { username: 'Anna', password: WRONG_PASSWORD })).data.error,
    'mateix missatge'
  );
  const login = await call('POST', '/api/auth/login', { username: 'anna', password: PASSWORD });
  assert.strictEqual(login.status, 200);
  const token = login.data.token;
  assert.strictEqual((await call('GET', '/api/auth/me', null, token)).data.user.displayName, 'Anna');
  assert.strictEqual((await call('GET', '/api/auth/me', null, 'inventat')).data.authenticated, false);
  const expiring = (await call('POST', '/api/auth/login', { username: 'anna', password: PASSWORD })).data.token;
  const realNow = Date.now;
  Date.now = () => realNow() + 31 * 24 * 60 * 60 * 1000;
  try {
    assert.strictEqual((await call('GET', '/api/auth/me', null, expiring)).data.authenticated, false, 'sessió caducada');
  } finally {
    Date.now = realNow;
  }
  const closing = (await call('POST', '/api/auth/login', { username: 'anna', password: PASSWORD })).data.token;
  assert.strictEqual((await call('POST', '/api/auth/logout', {}, closing)).status, 200);
  assert.strictEqual((await call('GET', '/api/auth/me', null, closing)).data.authenticated, false, 'logout invalida el token');

  // Endpoints d'organitzador protegits
  const anonymous = await call('POST', '/api/games', { playlistId: 'x' });
  assert.strictEqual(anonymous.status, 401);
  assert.strictEqual(anonymous.data.code, 'organizer_auth_required');

  // Partides per propietari
  const playlist = (await call('GET', '/api/playlists')).data.find(item => item.songCount >= 25);
  const game = (await call('POST', '/api/games', { playlistId: playlist.id, players: ['Prova'] }, token)).data;
  assert.ok(game.id);
  assert.strictEqual((await call('POST', `/api/games/${game.id}/join`, { playerId: 'p1' })).status, 200, 'els jugadors no tenen compte');
  assert.strictEqual(
    (await call('POST', `/api/games/${game.id}/lyrics/offset`, { offsetMs: 100 }, berta.data.token)).status,
    403,
    'un altre usuari no la controla'
  );
  assert.strictEqual((await call('POST', `/api/games/${game.id}/lyrics/offset`, { offsetMs: 100 }, token)).status, 200);
  assert.ok((await call('GET', '/api/games', null, token)).data.games.some(item => item.id === game.id));
  assert.ok(
    !(await call('GET', '/api/games', null, berta.data.token)).data.games.some(item => item.id === game.id),
    'no la veu als seus llistats'
  );

  // Credencials de Spotify per usuari, xifrades i aïllades
  assert.strictEqual((await call('PUT', '/api/spotify/credentials', { clientId: 'app-anna', clientSecret: 'secret-anna' })).status, 401);
  assert.strictEqual(
    (await call('PUT', '/api/spotify/credentials', { clientId: 'x', clientSecret: 'dolent' }, token)).status,
    400,
    'credencials invàlides'
  );
  const saved = await call('PUT', '/api/spotify/credentials', { clientId: 'app-anna', clientSecret: 'secret-anna' }, token);
  assert.deepStrictEqual(saved.data, { configured: true, clientId: 'app-anna' });
  const row = sqlite.open().prepare('SELECT * FROM spotify_credentials').get();
  assert.ok(row.client_secret_encrypted.startsWith('v1.') && !row.client_secret_encrypted.includes('secret-anna'), 'xifrat a disc');
  const annaId = sqlite.findUserByName('Anna').id;
  const bertaId = sqlite.findUserByName('Berta').id;
  assert.strictEqual(row.organizer_id, annaId);
  await credentials.saveConnection(annaId, 'refresh-anna');
  assert.ok(
    !JSON.stringify(sqlite.open().prepare('SELECT * FROM spotify_connections').all()).includes('refresh-anna'),
    'refresh token xifrat'
  );
  const status = await call('GET', '/api/spotify/status', null, token);
  assert.deepStrictEqual([status.data.configured, status.data.authenticated, status.data.clientId], [true, true, 'app-anna']);
  assert.ok(!status.text.includes('secret-anna') && !status.text.includes('refresh-anna'));
  const other = await call('GET', '/api/spotify/status', null, berta.data.token);
  assert.deepStrictEqual(
    [other.data.configured, other.data.authenticated, other.data.clientId],
    [false, false, null],
    'aïllament entre usuaris'
  );
  assert.deepStrictEqual(await credentials.getCredentials(annaId), { clientId: 'app-anna', clientSecret: 'secret-anna' });
  assert.strictEqual(await credentials.getCredentials(bertaId), null);
  assert.strictEqual(await credentials.getRefreshToken(annaId), 'refresh-anna');
  // Canviar el Client ID invalida la connexió; esborrar-les també
  await call('PUT', '/api/spotify/credentials', { clientId: 'app-nova', clientSecret: 'secret-nou' }, token);
  assert.strictEqual((await call('GET', '/api/spotify/status', null, token)).data.authenticated, false);
  assert.strictEqual((await call('DELETE', '/api/spotify/credentials', null, token)).status, 200);
  assert.strictEqual((await call('GET', '/api/spotify/status', null, token)).data.configured, false);
  // El login de Spotify demana primer credencials
  assert.strictEqual((await call('POST', '/api/spotify/login', {}, token)).data.code, 'spotify_not_configured');

  // Límit d'intents: 5 fallits i el sisè (encara que sigui correcte) rep 429
  for (let i = 0; i < 5; i += 1)
    assert.strictEqual((await call('POST', '/api/auth/login', { username: 'Berta', password: WRONG_PASSWORD })).status, 401);
  assert.strictEqual((await call('POST', '/api/auth/login', { username: 'Berta', password: OTHER_PASSWORD })).status, 429);

  console.log('Local accounts test OK · registre, sessions, propietat de partides, credencials xifrades per usuari i límit d’intents');
  server.close();
})().catch(error => {
  console.error('Local accounts test ERROR:', error);
  process.exit(1);
});
