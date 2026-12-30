require('./helpers/only-mode')('supabase');
// Reintents en trobar dispositiu i en reproduir, amb Supabase i Spotify simulats.
process.env.BINGO_MODE = 'supabase'; // aquest test cobreix el mode supabase
const assert = require('assert');

process.env.SPOTIFY_TOKEN_ENCRYPTION_KEY = 'clau-de-xifratge-de-prova';
process.env.SPOTIFY_STATE_SECRET = 'clau-del-state-de-prova';
process.env.SPOTIFY_DEVICE_RETRY_MS = '0';

const { encrypt } = require('../server/spotify/secrets');
const rows = {
  spotify_credentials: [{ organizer_id: 'org', client_id: 'app', client_secret_encrypted: encrypt('secret') }],
  spotify_connections: [{ organizer_id: 'org', refresh_token_encrypted: encrypt('refresh') }]
};
const fakeSupabase = {
  from(name) {
    return {
      select() {
        return {
          eq(column, value) {
            return {
              async maybeSingle() {
                return { data: rows[name].find(row => row[column] === value) || null, error: null };
              }
            };
          }
        };
      },
      update() {
        return {
          async eq() {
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
const spotify = require('../server/spotify/client');

let script;
let calls;
const device = { id: 'dev-1', is_active: false, is_restricted: false };
global.fetch = async (url, options = {}) => {
  const target = new URL(String(url));
  const method = options.method || 'GET';
  const json = (status, data) => ({ ok: status < 400, status, text: async () => JSON.stringify(data), json: async () => data });
  if (target.hostname === 'accounts.spotify.com') return json(200, { access_token: 'at', expires_in: 3600 });
  calls.push(`${method} ${target.pathname}`);
  if (target.pathname === '/v1/me/player/devices') return json(200, { devices: script.devices() });
  if (target.pathname === '/v1/me/player/play') {
    calls.playBody = options.body ? JSON.parse(options.body) : null;
    return script.play();
  }
  if (target.pathname === '/v1/me/player/seek') {
    calls.seekPositionMs = Number(target.searchParams.get('position_ms'));
    return script.seek ? script.seek() : noContent;
  }
  if (target.pathname === '/v1/me/player/pause') return script.play();
  if (target.pathname.startsWith('/v1/tracks/')) return script.track ? script.track() : json(404, {});
  if (target.pathname === '/v1/me/player' && method === 'PUT') {
    calls.transferBody = JSON.parse(options.body);
    return json(204, {});
  }
  throw new Error(`Petició inesperada: ${method} ${target.pathname}`);
};
const noContent = { ok: true, status: 204, text: async () => '', json: async () => ({}) };
const fail = status => ({ ok: false, status, text: async () => '{}', json: async () => ({ error: { message: `error ${status}` } }) });
const count = what => calls.filter(call => call === what).length;
const song = { title: 'Cançó', artist: 'Artista', uri: 'spotify:track:1', number: 1 };
const play = () => spotify.playSpotifySong({ playlist: {} }, song, 'org');
function setup(overrides) {
  calls = [];
  script = { devices: () => [device], play: () => noContent, ...overrides };
}

(async () => {
  // Portada de la cançó: la de la playlist, la que demana a Spotify si no hi és, o cap si Spotify no la dona
  setup({});
  assert.strictEqual(
    (await spotify.playSpotifySong({ playlist: {} }, { ...song, image: 'https://img/1.jpg' }, 'org')).image,
    'https://img/1.jpg'
  );
  assert.strictEqual(count('GET /v1/tracks/1'), 0, 'amb portada desada no es demana res més');
  setup({
    track: () => ({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ album: { images: [{ url: 'https://img/2.jpg' }] } }),
      json: async () => ({})
    })
  });
  assert.strictEqual((await spotify.playSpotifySong({ playlist: {} }, { ...song, spotifyId: '1' }, 'org')).image, 'https://img/2.jpg');
  setup({});
  assert.strictEqual((await spotify.playSpotifySong({ playlist: {} }, { ...song, spotifyId: '1' }, 'org')).image, null);
  setup({});
  await spotify.playSpotifySong({ playlist: {} }, song, 'org', { positionMs: 1234 });
  assert.strictEqual(calls.playBody.position_ms, 1234);
  assert.strictEqual(calls.seekPositionMs, 1234);

  // Spotify pot respondre al seek amb un 2xx i el cos buit (o només espais).
  setup({ seek: () => ({ ok: true, status: 200, text: async () => '  \n', json: async () => ({}) }) });
  await spotify.playSpotifySong({ playlist: {} }, song, 'org', { positionMs: 4321 });
  assert.strictEqual(calls.seekPositionMs, 4321);

  // Llista buida les dues primeres vegades: el dispositiu apareix al tercer intent
  let n = 0;
  setup({ devices: () => (++n < 3 ? [] : [device]) });
  assert.strictEqual((await play()).uri, 'spotify:track:1');
  assert.strictEqual(count('GET /v1/me/player/devices'), 3);
  assert.strictEqual(count('PUT /v1/me/player/play'), 1);

  // Mai apareix cap dispositiu: falla amb el missatge clar, després de 3 intents
  setup({ devices: () => [] });
  await assert.rejects(play, /Obre Spotify en un mòbil/);
  assert.strictEqual(count('GET /v1/me/player/devices'), 3);
  assert.strictEqual(count('PUT /v1/me/player/play'), 0);

  // Dispositiu llistat però adormit: play 404 -> transfereix la reproducció -> segon play correcte
  let plays = 0;
  setup({ play: () => (++plays === 1 ? fail(404) : noContent) });
  assert.strictEqual((await play()).uri, 'spotify:track:1');
  assert.strictEqual(count('PUT /v1/me/player/play'), 2);
  assert.strictEqual(count('PUT /v1/me/player'), 1);
  assert.deepStrictEqual(calls.transferBody, { device_ids: ['dev-1'], play: false });
  assert.ok(calls.indexOf('PUT /v1/me/player') < calls.lastIndexOf('PUT /v1/me/player/play'), 'la transferència va abans del segon play');

  // 404 persistent: un sol reintent, després falla
  setup({ play: () => fail(404) });
  await assert.rejects(play, /No hi ha cap dispositiu Spotify actiu/);
  assert.strictEqual(count('PUT /v1/me/player/play'), 2);
  assert.strictEqual(count('PUT /v1/me/player'), 1);

  // 403 (usuari no autoritzat): no es reintenta ni es transfereix
  setup({ play: () => fail(403) });
  await assert.rejects(play, /Spotify ha rebutjat la reproducció/);
  assert.strictEqual(count('PUT /v1/me/player/play'), 1);
  assert.strictEqual(count('PUT /v1/me/player'), 0);

  // Pausa sense dispositiu: un sol intent (finalitzar no s'ha de retardar)
  setup({ devices: () => [] });
  await assert.rejects(() => spotify.pauseSpotify('org'), /dispositiu actiu/);
  assert.strictEqual(count('GET /v1/me/player/devices'), 1);

  // Represa sense dispositiu al primer intent: reintenta
  n = 0;
  setup({ devices: () => (++n < 2 ? [] : [device]) });
  await spotify.resumeSpotify('org');
  assert.strictEqual(count('GET /v1/me/player/devices'), 2);
  assert.strictEqual(count('PUT /v1/me/player/play'), 1);

  // Dispositiu triat a la partida: sona al triat encara que n'hi hagi un altre d'actiu
  const phone = { id: 'phone', name: 'Mòbil', type: 'Smartphone', is_active: false, is_restricted: false };
  const chrome = { id: 'chrome', name: 'Chrome', type: 'Computer', is_active: true, is_restricted: false };
  const playUrls = [];
  const originalFetch = global.fetch;
  global.fetch = async (url, options) => {
    const target = new URL(String(url));
    if (target.pathname.startsWith('/v1/me/player/') && target.pathname !== '/v1/me/player/devices')
      playUrls.push(target.searchParams.get('device_id'));
    return originalFetch(url, options);
  };
  setup({ devices: () => [chrome, phone] });
  let result = await spotify.playSpotifySong({ playlist: {}, deviceId: 'phone' }, song, 'org');
  assert.strictEqual(playUrls.at(-1), 'phone');
  assert.strictEqual(result.deviceFallback, false);
  // Sense dispositiu triat: l'actiu
  result = await spotify.playSpotifySong({ playlist: {} }, song, 'org');
  assert.strictEqual(playUrls.at(-1), 'chrome');
  assert.strictEqual(result.deviceFallback, false);
  // Dispositiu triat absent: cau a l'actiu i ho indica
  result = await spotify.playSpotifySong({ playlist: {}, deviceId: 'gone' }, song, 'org');
  assert.strictEqual(playUrls.at(-1), 'chrome');
  assert.strictEqual(result.deviceFallback, true);
  // Dispositiu triat restringit: no s'usa
  setup({ devices: () => [chrome, { ...phone, is_restricted: true }] });
  result = await spotify.playSpotifySong({ playlist: {}, deviceId: 'phone' }, song, 'org');
  assert.strictEqual(playUrls.at(-1), 'chrome');
  assert.strictEqual(result.deviceFallback, true);
  // Pausa i represa al dispositiu triat
  setup({ devices: () => [chrome, phone] });
  assert.deepStrictEqual(await spotify.pauseSpotify('org', 'phone'), { deviceFallback: false });
  assert.strictEqual(playUrls.at(-1), 'phone');
  assert.deepStrictEqual(await spotify.resumeSpotify('org', 'gone'), { deviceFallback: true });
  assert.strictEqual(playUrls.at(-1), 'chrome');
  // Llistat normalitzat
  setup({ devices: () => [chrome, { ...phone, is_restricted: true }] });
  assert.deepStrictEqual(await spotify.listSpotifyDevices('org'), [
    { id: 'chrome', name: 'Chrome', type: 'Computer', isActive: true, isRestricted: false },
    { id: 'phone', name: 'Mòbil', type: 'Smartphone', isActive: false, isRestricted: true }
  ]);
  global.fetch = originalFetch;

  console.log('Spotify playback test OK · reintents de dispositiu i transferència en 404');
})().catch(error => {
  console.error(`Spotify playback test ERROR: ${error.stack}`);
  process.exitCode = 1;
});
