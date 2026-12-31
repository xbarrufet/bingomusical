require('./helpers/only-mode')('local');
process.env.BINGO_MODE = 'local';
process.env.NODE_ENV = 'test';
process.env.SPOTIFY_TEST_ACCESS_TOKEN = 'test-token';
process.env.SPOTIFY_DEVICE_RETRY_MS = '0';
const assert = require('assert');
const http = require('http');
const { register } = require('../server/auth/local-auth');
const { handleHttpRequest } = require('../server/http');

const server = http.createServer(handleHttpRequest);
const { token } = register({ username: 'organitzador', password: 'contrasenya-segura' });
const ID = '4eHbdreAnSOrDDsFfc4Fpm';
const realFetch = global.fetch;
const spotifyCalls = [];
let devices = [{ id: 'dev-1', name: 'Mòbil', is_active: true, is_restricted: false }];
let playStatus = 204;

global.fetch = async (target, options = {}) => {
  const u = new URL(target);
  if (u.hostname === '127.0.0.1') return realFetch(target, options);
  assert.strictEqual(u.hostname, 'api.spotify.com');
  spotifyCalls.push(`${options.method || 'GET'} ${u.pathname}${u.search}${options.body ? ` ${options.body}` : ''}`);
  if (u.pathname === '/v1/me/player/devices') return Response.json({ devices });
  if (u.pathname === '/v1/me/player/play' || u.pathname === '/v1/me/player/pause') return new Response(null, { status: playStatus });
  return new Response('{}', { status: 404 });
};
async function call(base, path, payload, auth = true) {
  const response = await realFetch(`${base}${path}`, {
    method: 'POST',
    headers: { ...(auth ? { Authorization: `Bearer ${token}` } : {}), 'Content-Type': 'application/json' },
    body: JSON.stringify(payload ?? {})
  });
  const raw = await response.text();
  return { status: response.status, data: raw ? JSON.parse(raw) : {} };
}
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    // Amb BINGO_TEST_AUTH_BYPASS (CI) tota petició compta com a organitzador de prova
    if (!process.env.BINGO_TEST_AUTH_BYPASS) {
      assert.strictEqual((await call(base, '/api/spotify/play-track', { spotifyId: ID }, false)).status, 401, 'sense sessió');
      assert.strictEqual((await call(base, '/api/spotify/pause', {}, false)).status, 401, 'sense sessió');
    }

    let response = await call(base, '/api/spotify/play-track', { spotifyId: 'no és un id' });
    assert.strictEqual(response.status, 400);
    assert.ok(!spotifyCalls.some(item => item.includes('/play')), 'un codi invàlid no toca Spotify');

    response = await call(base, '/api/spotify/play-track', { spotifyId: `https://open.spotify.com/track/${ID}?si=x` });
    assert.strictEqual(response.status, 200);
    assert.strictEqual(response.data.playing, true);
    assert.ok(spotifyCalls.some(item => item.startsWith('PUT /v1/me/player/play?device_id=dev-1') && item.includes(`spotify:track:${ID}`)));

    // Cap dispositiu actiu: es fa servir el primer disponible
    devices = [{ id: 'dev-2', name: 'Ordinador', is_active: false, is_restricted: false }];
    response = await call(base, '/api/spotify/play-track', { spotifyId: ID });
    assert.strictEqual(response.status, 200);
    assert.ok(spotifyCalls.some(item => item.includes('device_id=dev-2')));

    response = await call(base, '/api/spotify/pause', {});
    assert.strictEqual(response.status, 200);
    assert.ok(spotifyCalls.some(item => item.startsWith('PUT /v1/me/player/pause?device_id=dev-2')));

    // Sense dispositius
    devices = [];
    response = await call(base, '/api/spotify/play-track', { spotifyId: ID });
    assert.strictEqual(response.status, 409);
    assert.strictEqual(response.data.code, 'spotify_no_device');
    assert.strictEqual((await call(base, '/api/spotify/pause', {})).status, 409);

    // Dispositiu adormit: 404 al play, es transfereix la reproducció i es reintenta
    devices = [{ id: 'dev-3', name: 'Altaveu', is_active: true, is_restricted: false }];
    playStatus = 404;
    await call(base, '/api/spotify/play-track', { spotifyId: ID });
    assert.ok(
      spotifyCalls.some(item => item.startsWith('PUT /v1/me/player ')),
      'transfereix al dispositiu'
    );
    playStatus = 204;

    // Spotify no connectat (sense el testimoni de prova ni credencials)
    delete process.env.SPOTIFY_TEST_ACCESS_TOKEN;
    response = await call(base, '/api/spotify/play-track', { spotifyId: ID });
    assert.strictEqual(response.status, 401);
    assert.strictEqual(response.data.code, 'spotify_auth_required');
    console.log('Spotify play-track test OK · reproducció puntual, pausa, dispositius i errors');
  } finally {
    global.fetch = realFetch;
    server.close();
  }
})().catch(error => {
  console.error(error);
  process.exit(1);
});
