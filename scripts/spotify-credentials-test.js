require('./helpers/only-mode')('supabase');
// Credencials de Spotify per organitzador, en procés, amb Supabase i Spotify simulats.
process.env.BINGO_MODE = 'supabase'; // aquest test cobreix el mode supabase
const assert = require('assert');
const { Readable } = require('stream');

process.env.SPOTIFY_TOKEN_ENCRYPTION_KEY = 'clau-de-xifratge-de-prova';
process.env.SPOTIFY_STATE_SECRET = 'clau-del-state-de-prova';
process.env.SPOTIFY_REDIRECT_URI = 'http://127.0.0.1:3000/api/spotify/callback';
delete process.env.SPOTIFY_CLIENT_ID;
delete process.env.SPOTIFY_CLIENT_SECRET;

// --- Supabase simulat -------------------------------------------------------
const db = { organizers: [], spotify_credentials: [], spotify_connections: [] };
const keyOf = row => row.organizer_id ?? row.id;
const fakeSupabase = {
  auth: {
    getUser: async token =>
      token.startsWith('tok-')
        ? { data: { user: { id: token.slice(4), email: `${token.slice(4)}@test` } }, error: null }
        : { data: {}, error: { message: 'invalid' } }
  },
  from(name) {
    const rows = db[name];
    const col = name === 'organizers' ? 'id' : 'organizer_id';
    return {
      select() {
        return {
          eq(column, value) {
            return {
              async maybeSingle() {
                return { data: rows.find(row => row[column] === value) || null, error: null };
              }
            };
          }
        };
      },
      async upsert(row) {
        const index = rows.findIndex(item => keyOf(item) === keyOf(row));
        if (index >= 0) rows[index] = { ...rows[index], ...row };
        else rows.push({ ...row });
        return { error: null };
      },
      update(patch) {
        return {
          async eq(column, value) {
            rows.filter(row => row[column] === value).forEach(row => Object.assign(row, patch));
            return { error: null };
          }
        };
      },
      delete() {
        return {
          async eq(column, value) {
            for (let i = rows.length - 1; i >= 0; i--) if (rows[i][column] === value) rows.splice(i, 1);
            return { error: null };
          }
        };
      }
    };
  }
};
const supabaseModule = require('../server/db/supabase');
supabaseModule.supabase = fakeSupabase;
supabaseModule.supabaseConfigured = true;

// --- Spotify simulat --------------------------------------------------------
const validApps = { 'app-1': 'secret-1', 'app-1b': 'secret-1b', 'app-2': 'secret-2' };
const tokenCalls = [];
global.fetch = async (url, options = {}) => {
  const target = String(url);
  const json = (status, data) => ({ ok: status < 400, status, text: async () => JSON.stringify(data), json: async () => data });
  if (target === 'https://accounts.spotify.com/api/token') {
    const [clientId, clientSecret] = Buffer.from(options.headers.Authorization.replace('Basic ', ''), 'base64').toString().split(':');
    const params = new URLSearchParams(options.body);
    tokenCalls.push({ clientId, grant: params.get('grant_type') });
    if (validApps[clientId] !== clientSecret) return json(400, { error: 'invalid_client', error_description: 'Invalid client' });
    if (params.get('grant_type') === 'authorization_code')
      return json(200, { access_token: `at-${clientId}`, refresh_token: `rt-${clientId}`, expires_in: 3600 });
    if (params.get('grant_type') === 'refresh_token') return json(200, { access_token: `at-${clientId}-refreshed`, expires_in: 3600 });
    return json(200, { access_token: 'app-token', expires_in: 3600 });
  }
  if (target === 'https://api.spotify.com/v1/me') return json(200, { id: 'spotify-user' });
  if (target === 'https://api.spotify.com/v1/me/player')
    return json(200, { item: { uri: options.headers.Authorization }, progress_ms: 1, is_playing: true });
  throw new Error(`Petició inesperada: ${target}`);
};

const { handle: handleCredentialsRoute } = require('../server/routes/spotify-credentials');
const { handle: handleSpotifyRoute } = require('../server/routes/spotify');
const handle = async (req, res, url) => {
  await handleCredentialsRoute(req, res, url);
  if (!res.headersSent) await handleSpotifyRoute(req, res, url);
};
const spotify = require('../server/spotify/client');
const credentialsStore = require('../server/spotify/credentials');
const { decrypt } = require('../server/spotify/secrets');

async function call(method, path, token, payload) {
  const req = Readable.from(payload === undefined ? [] : [JSON.stringify(payload)]);
  req.method = method;
  req.headers = token ? { authorization: `Bearer tok-${token}` } : {};
  let status;
  let text = '';
  const res = {
    headersSent: false,
    writeHead(code) {
      status = code;
      this.headersSent = true;
    },
    end(data) {
      text = data || '';
    }
  };
  await handle(req, res, new URL(`http://localhost${path}`));
  return { status, raw: text, body: text ? JSON.parse(text) : null, location: null };
}
async function callback(organizer, query = {}) {
  const state = credentialsStore.createOAuthState(organizer, '/');
  const url = new URL(`http://localhost/api/spotify/callback?${new URLSearchParams({ state, code: 'abc', ...query })}`);
  let status;
  let headers;
  const res = {
    writeHead(code, h) {
      status = code;
      headers = h;
    },
    end() {}
  };
  await spotify.spotifyCallback({}, res, url);
  return { status, location: headers?.Location };
}
const save = (org, clientId, clientSecret) => call('PUT', '/api/spotify/credentials', org, { clientId, clientSecret });
const status = org => call('GET', '/api/spotify/status', org);

(async () => {
  // Sense sessió → 401
  let r = await call('PUT', '/api/spotify/credentials', null, { clientId: 'a', clientSecret: 'b' });
  assert.strictEqual(r.status, 401);
  assert.strictEqual(r.body.code, 'organizer_auth_required');
  r = await call('DELETE', '/api/spotify/credentials', null);
  assert.strictEqual(r.status, 401);

  // Sense credencials: configured false encara que hi hagi variables d'entorn; login → 503
  process.env.SPOTIFY_CLIENT_ID = 'app-1';
  process.env.SPOTIFY_CLIENT_SECRET = 'secret-1';
  r = await status('org1');
  assert.strictEqual(r.body.configured, false);
  assert.strictEqual(r.body.authenticated, false);
  r = await call('POST', '/api/spotify/login', 'org1', {});
  assert.strictEqual(r.status, 503);
  assert.strictEqual(r.body.code, 'spotify_not_configured');
  delete process.env.SPOTIFY_CLIENT_ID;
  delete process.env.SPOTIFY_CLIENT_SECRET;

  // Camps buits → 400
  r = await save('org1', '', 'secret-1');
  assert.strictEqual(r.status, 400);
  assert.match(r.body.error, /Client ID/);
  r = await save('org1', 'app-1', '');
  assert.strictEqual(r.status, 400);
  assert.match(r.body.error, /Client Secret/);

  // Credencials errònies: no es desa res
  r = await save('org1', 'app-1', 'secret-dolent');
  assert.strictEqual(r.status, 400);
  assert.strictEqual(db.spotify_credentials.length, 0);

  // Credencials correctes: es desen xifrades i la resposta no porta el secret
  r = await save('org1', 'app-1', 'secret-1');
  assert.strictEqual(r.status, 200);
  assert.ok(!r.raw.includes('secret-1'));
  const row = db.spotify_credentials[0];
  assert.strictEqual(row.client_id, 'app-1');
  assert.notStrictEqual(row.client_secret_encrypted, 'secret-1');
  assert.strictEqual(decrypt(row.client_secret_encrypted), 'secret-1');
  r = await status('org1');
  assert.deepStrictEqual([r.body.configured, r.body.clientId, r.body.authenticated], [true, 'app-1', false]);
  assert.ok(!r.raw.includes('secret-1') && !r.raw.includes(row.client_secret_encrypted));

  // Login amb el client_id de l'organitzador
  r = await call('POST', '/api/spotify/login', 'org1', {});
  assert.strictEqual(r.status, 200);
  assert.strictEqual(new URL(r.body.url).searchParams.get('client_id'), 'app-1');

  // Callback amb les credencials de l'organitzador; refresh token xifrat
  let cb = await callback('org1');
  assert.strictEqual(cb.status, 302);
  assert.match(cb.location, /spotify_connected=1/);
  assert.strictEqual(decrypt(db.spotify_connections[0].refresh_token_encrypted), 'rt-app-1');
  assert.strictEqual((await status('org1')).body.authenticated, true);

  // Mateix client_id: connexió mantinguda (secret buit = no-op; secret nou = actualitza)
  assert.strictEqual((await save('org1', 'app-1', '')).status, 200);
  assert.strictEqual((await status('org1')).body.authenticated, true);
  assert.strictEqual((await save('org1', 'app-1', 'secret-1')).status, 200);
  assert.strictEqual((await status('org1')).body.authenticated, true);

  // Aïllament: dos organitzadors, dues apps
  assert.strictEqual((await save('org2', 'app-2', 'secret-2')).status, 200);
  await callback('org2');
  const one = await spotify.spotifyPlaybackProgress('org1');
  const two = await spotify.spotifyPlaybackProgress('org2');
  assert.strictEqual(one.uri, 'Bearer at-app-1');
  assert.strictEqual(two.uri, 'Bearer at-app-2');
  assert.strictEqual(db.spotify_credentials.length, 2);
  assert.strictEqual(decrypt(db.spotify_connections.find(c => c.organizer_id === 'org2').refresh_token_encrypted), 'rt-app-2');

  // Refresh amb les credencials pròpies (cache buida)
  const refreshes = tokenCalls.filter(call => call.grant === 'refresh_token');
  assert.ok(refreshes.every(call => ['app-1', 'app-2'].includes(call.clientId)));

  // Canvi de client_id: invalida la connexió d'org1 però no la d'org2
  assert.strictEqual((await save('org1', 'app-1b', 'secret-1b')).status, 200);
  r = await status('org1');
  assert.deepStrictEqual([r.body.clientId, r.body.authenticated], ['app-1b', false]);
  assert.strictEqual((await status('org2')).body.authenticated, true);
  await assert.rejects(() => spotify.spotifyPlaybackProgress('org1'), /Connecta primer/);

  // Esborrar credencials: desconnecta; un callback posterior no intercanvia cap codi
  await callback('org1');
  assert.strictEqual((await status('org1')).body.authenticated, true);
  r = await call('DELETE', '/api/spotify/credentials', 'org1');
  assert.strictEqual(r.status, 200);
  r = await status('org1');
  assert.deepStrictEqual([r.body.configured, r.body.authenticated, r.body.clientId], [false, false, null]);
  const before = tokenCalls.length;
  cb = await callback('org1');
  assert.match(cb.location, /spotify_error=spotify_not_configured/);
  assert.strictEqual(tokenCalls.length, before);

  // Secret il·legible (clau canviada) → 409 amb missatge clar, no 500 opac
  db.spotify_credentials.find(c => c.organizer_id === 'org2').client_secret_encrypted = 'v1.a.b.c';
  await assert.rejects(
    () => credentialsStore.getCredentials('org2'),
    error => error.status === 409 && /Torna-les a introduir/.test(error.message)
  );

  // Sense clau de xifratge: error explícit, no es desa res
  const savedKey = process.env.SPOTIFY_TOKEN_ENCRYPTION_KEY;
  delete process.env.SPOTIFY_TOKEN_ENCRYPTION_KEY;
  const count = db.spotify_credentials.length;
  r = await save('org3', 'app-2', 'secret-2');
  assert.strictEqual(r.status, 500);
  assert.match(r.body.error, /SPOTIFY_TOKEN_ENCRYPTION_KEY/);
  assert.strictEqual(db.spotify_credentials.length, count);
  process.env.SPOTIFY_TOKEN_ENCRYPTION_KEY = savedKey;

  console.log('Spotify credentials test OK · desar, validar, aïllament, canvi i esborrat de credencials');
})().catch(error => {
  console.error(`Spotify credentials test ERROR: ${error.stack}`);
  process.exitCode = 1;
});
