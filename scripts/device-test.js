// Prova en procés de la tria de dispositiu de Spotify: llistat, validació, persistència, ús en reproduir i fallback. Spotify és simulat.
process.env.NODE_ENV = 'test';
process.env.BINGO_TEST_AUTH_BYPASS = '1';
for (const key of ['SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY'])
  process.env[key] = '';

const http = require('http');
const assert = require('assert');

// --- Simulacions (abans de carregar els serveis, que desestructuren el mòdul de Spotify) ---
const spotify = require('../server/spotify/client');
const credentialsStore = require('../server/spotify/credentials');
let connected = true;
let fallback = false;
const seen = [];
const DEVICES = [
  { id: 'chrome', name: 'Chrome', type: 'Computer', isActive: true, isRestricted: false },
  { id: 'phone', name: 'Mòbil', type: 'Smartphone', isActive: false, isRestricted: false },
  { id: 'tv', name: 'TV', type: 'TV', isActive: false, isRestricted: true }
];
credentialsStore.status = async () => ({ authenticated: connected, configured: true });
spotify.listSpotifyDevices = async () => DEVICES;
spotify.playSpotifySong = async (game, song) => {
  seen.push(['play', game.deviceId]);
  return { uri: 'spotify:track:1', durationMs: 1000, image: null, year: null, deviceFallback: fallback };
};
spotify.pauseSpotify = async (organizerId, deviceId) => {
  seen.push(['pause', deviceId]);
  return { deviceFallback: fallback };
};
spotify.resumeSpotify = async (organizerId, deviceId) => {
  seen.push(['resume', deviceId]);
  return { deviceFallback: fallback };
};

const { handleHttpRequest } = require('../server/http');
const { hydrateGame } = require('../server/db/repositories');

const server = http.createServer(handleHttpRequest);
async function call(base, path, body, method = 'POST', headers = {}) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body ? JSON.stringify(body) : undefined
  });
  const raw = await response.text();
  let data = {};
  try {
    data = raw ? JSON.parse(raw) : {};
  } catch {
    data = { raw };
  }
  return { status: response.status, data };
}

async function main() {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    // Llistat
    const list = await call(base, '/api/spotify/devices', null, 'GET');
    assert.strictEqual(list.status, 200);
    assert.deepStrictEqual(list.data, DEVICES);
    connected = false;
    assert.strictEqual((await call(base, '/api/spotify/devices', null, 'GET')).status, 401, 'sense Spotify connectat');
    connected = true;

    const playlist = (await call(base, '/api/playlists', null, 'GET')).data.find(item => item.songCount >= 25);
    const game = (await call(base, '/api/games', { gameType: 'discovery', playlistId: playlist.id })).data;
    assert.strictEqual(game.deviceId, null, 'sense dispositiu triat per defecte');

    // Triar: vàlid, desconegut i restringit
    let response = await call(base, `/api/games/${game.id}/device`, { deviceId: 'phone' });
    assert.strictEqual(response.status, 200);
    assert.strictEqual(response.data.deviceId, 'phone');
    for (const deviceId of ['no-existeix', 'tv']) {
      response = await call(base, `/api/games/${game.id}/device`, { deviceId });
      assert.strictEqual(response.status, 400, deviceId);
    }
    assert.strictEqual(
      (await call(base, `/api/games/${game.id}`, null, 'GET')).data.deviceId,
      'phone',
      'un dispositiu invàlid no canvia el desat'
    );

    // La reproducció, la pausa i la represa usen el dispositiu triat
    response = await call(base, `/api/games/${game.id}/draw`, {});
    assert.strictEqual(response.status, 200);
    assert.strictEqual(response.data.playbackWarning, null);
    await call(base, `/api/games/${game.id}/pause`, {});
    await call(base, `/api/games/${game.id}/resume`, {});
    assert.deepStrictEqual(seen, [
      ['play', 'phone'],
      ['pause', 'phone'],
      ['resume', 'phone']
    ]);

    // Fallback: avís a la resposta; el dispositiu es conserva i l'avís desapareix quan torna
    fallback = true;
    response = await call(base, `/api/games/${game.id}/draw`, {});
    assert.match(response.data.playbackWarning, /no està disponible/);
    assert.strictEqual(response.data.deviceId, 'phone');
    fallback = false;
    response = await call(base, `/api/games/${game.id}/draw`, {});
    assert.strictEqual(response.data.playbackWarning, null);

    // La TV vinculada no pot canviar el dispositiu
    const tv = (await call(base, '/api/tv/sessions')).data;
    assert.strictEqual((await call(base, `/api/games/${game.id}/tv/pair`, { code: tv.code })).status, 200);
    response = await call(base, `/api/games/${game.id}/device`, { deviceId: 'chrome' }, 'POST', {
      'X-TV-Session': tv.sessionId,
      'X-TV-Secret': tv.secret
    });
    assert.strictEqual(response.status, 403);
    assert.strictEqual((await call(base, `/api/games/${game.id}`, null, 'GET')).data.deviceId, 'phone');

    // Tornar a automàtic
    response = await call(base, `/api/games/${game.id}/device`, { deviceId: null });
    assert.strictEqual(response.status, 200);
    assert.strictEqual(response.data.deviceId, null);

    // Persistència: el dispositiu es recupera de game_config
    const row = {
      id: 'G1',
      group_id: 'G1',
      game_type: 'discovery',
      game_config: { deviceId: 'phone' },
      playlist_snapshot: { id: 'p', name: 'p', songs: [] },
      status: 'playing',
      created_at: new Date().toISOString()
    };
    assert.strictEqual(hydrateGame(row, [], [], []).deviceId, 'phone');
    assert.strictEqual(hydrateGame({ ...row, game_config: {} }, [], [], []).deviceId, null);
    console.log('Device test OK · tria de dispositiu, fallback avisat i TV sense permís');
  } finally {
    server.close();
  }
}
main().catch(error => {
  console.error(`Device test ERROR: ${error.stack}`);
  process.exitCode = 1;
});
