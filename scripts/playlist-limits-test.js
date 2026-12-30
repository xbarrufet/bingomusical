require('./helpers/only-mode')('local');
// Rang de cançons per joc: catàleg, llistat de Spotify per `gameType`, creació, càrrega i importació.
// Mode local amb Spotify simulat sobre `fetch`.
process.env.BINGO_MODE = 'local';
process.env.NODE_ENV = 'test';
process.env.BINGO_TEST_AUTH_BYPASS = '1';
process.env.SPOTIFY_TEST_ACCESS_TOKEN = 'token-de-prova';
delete process.env.BINGO_MIN_PLAYLIST_SONGS;
delete process.env.BINGO_MAX_PLAYLIST_SONGS;
for (const key of ['SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY'])
  process.env[key] = '';

const http = require('http');
const assert = require('assert');
const realFetch = global.fetch;
const reply = (status, data) => ({ ok: status < 400, status, text: async () => JSON.stringify(data), json: async () => data });
const track = n => ({
  uri: `spotify:track:T${n}`,
  id: `T${n}`,
  name: `Cançó ${n}`,
  artists: [{ name: 'Artista' }],
  album: { release_date: '2000', images: [] },
  duration_ms: 180000
});
const TRACKS = { BIGLIST150X: 150, MIDLIST040X: 40, SHORTLIST10X: 10 };
global.fetch = async (url, options) => {
  const target = new URL(String(url));
  if (target.hostname === 'accounts.spotify.com') return reply(200, { access_token: 'at', expires_in: 3600 });
  if (target.hostname !== 'api.spotify.com') return realFetch(url, options);
  if (target.pathname === '/v1/me/playlists')
    return reply(200, {
      next: null,
      items: [
        ['p0', 0],
        ['p8', 8],
        ['p30', 30],
        ['p90', 90],
        ['p120', 120]
      ].map(([id, total]) => ({ id, name: `Llista ${total}`, items: { total }, external_urls: {} }))
    });
  const match = target.pathname.match(/^\/v1\/playlists\/([^/]+)(\/items)?$/);
  if (match && TRACKS[match[1]])
    return match[2]
      ? reply(200, { next: null, items: Array.from({ length: TRACKS[match[1]] }, (_, i) => ({ item: track(i + 1) })) })
      : reply(200, { name: `Llista ${match[1]}` });
  throw new Error(`Petició inesperada: ${target.pathname}`);
};

const { handleHttpRequest } = require('../server/http');
const { importedPlaylists } = require('../server/state');
const server = http.createServer(handleHttpRequest);
async function call(base, path, body, method = 'POST') {
  const response = await realFetch(`${base}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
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
const songs = count => Array.from({ length: count }, (_, i) => ({ number: i + 1, title: `Cançó ${i + 1}`, artist: 'Artista' }));
const counts = result => result.data.map(item => item.songCount);

async function main() {
  await require('../server/spotify/credentials').saveConnection('test-organizer', 'refresh'); // l'organitzador de prova té Spotify connectat
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    // Catàleg: el rang és de cada joc
    const catalog = (await call(base, '/api/games/catalog', null, 'GET')).data;
    const limitsOf = id => catalog.games.find(item => item.id === id).playlistLimits;
    assert.deepStrictEqual(limitsOf('bingo'), { min: 25, max: 90 });
    assert.strictEqual(limitsOf('discovery'), null);
    for (const id of ['hitster-bso', 'hitster-music', 'hitster-custom'])
      assert.strictEqual(limitsOf(id), null, `${id} no té límit de cançons`);
    assert.ok(!catalog.games.some(item => item.id === 'hitster'), 'el placeholder hitster no es publica');
    assert.ok(!('playlistSongs' in catalog), 'ja no hi ha un rang global');

    // Llistat de Spotify segons el joc
    assert.deepStrictEqual(counts(await call(base, '/api/spotify/playlists', null, 'GET')), [30, 90], 'sense joc = Bingo');
    assert.deepStrictEqual(counts(await call(base, '/api/spotify/playlists?gameType=bingo', null, 'GET')), [30, 90]);
    assert.deepStrictEqual(
      counts(await call(base, '/api/spotify/playlists?gameType=bingo&limits=off', null, 'GET')),
      [8, 30, 90, 120],
      'limits=off: sense filtre'
    );
    assert.deepStrictEqual(
      counts(await call(base, '/api/spotify/playlists?gameType=discovery', null, 'GET')),
      [8, 30, 90, 120],
      'Descobriment: totes (menys les buides)'
    );
    assert.deepStrictEqual(counts(await call(base, '/api/spotify/playlists?gameType=hitster', null, 'GET')), [8, 30, 90, 120]);
    assert.strictEqual((await call(base, '/api/spotify/playlists?gameType=inventat', null, 'GET')).status, 400);

    // El rang del Bingo segueix les variables d'entorn
    process.env.BINGO_MIN_PLAYLIST_SONGS = '10';
    process.env.BINGO_MAX_PLAYLIST_SONGS = '100';
    assert.deepStrictEqual(counts(await call(base, '/api/spotify/playlists?gameType=bingo', null, 'GET')), [30, 90]);
    assert.deepStrictEqual(
      counts(await call(base, '/api/spotify/playlists?gameType=bingo', null, 'GET')).concat(limitsOf('bingo').min),
      [30, 90, 25],
      'el catàleg ja carregat no canvia'
    );
    assert.deepStrictEqual(
      (await call(base, '/api/games/catalog', null, 'GET')).data.games.find(item => item.id === 'bingo').playlistLimits,
      { min: 10, max: 100 }
    );
    delete process.env.BINGO_MIN_PLAYLIST_SONGS;
    delete process.env.BINGO_MAX_PLAYLIST_SONGS;

    // Creació segons el joc, amb playlists locals/importades de diverses mides
    for (const size of [0, 8, 30, 300])
      importedPlaylists.set(`mida-${size}`, {
        id: `mida-${size}`,
        file: null,
        name: `Mida ${size}`,
        description: '',
        spotifyUrl: '',
        songCount: size,
        songs: songs(size)
      });
    const create = (gameType, size) => call(base, '/api/games', { gameType, playlistId: `mida-${size}` });
    for (const size of [8, 30, 300])
      assert.strictEqual((await create('discovery', size)).status, 201, `Descobriment accepta ${size} cançons`);
    r = await create('discovery', 0);
    assert.strictEqual(r.status, 400);
    assert.match(r.data.error, /cap cançó/);
    assert.strictEqual((await create('bingo', 30)).status, 201, 'Bingo accepta 30');
    {
      const r = await create('bingo', 8);
      assert.strictEqual(r.status, 400, 'Bingo rebutja 8');
      assert.match(r.data.error, /entre 25 i 90/);
    }
    r = await create('bingo', 300);
    assert.strictEqual(r.status, 201, `Bingo amb 300 cançons: ${r.error || r.data.error}`);
    assert.strictEqual(r.data.maxSongs, 90, "el Bingo en tria 90 a l'atzar");
    const other = await create('bingo', 300);
    assert.strictEqual(other.data.maxSongs, 90);
    const g1 = await call(base, `/api/games/${r.data.id}`, null, 'GET');
    assert.strictEqual(g1.data.maxSongs, 90, 'la selecció es conserva en rellegir');

    // Una playlist de Spotify gran: Descobriment la carrega sencera, el Bingo en tria 90
    const stub = (size, id) => ({ playlistId: `spotify-${id}`, playlistName: 'Spotify', songCount: size });
    r = await call(base, '/api/games', { gameType: 'discovery', config: { songLimitEnabled: false }, ...stub(150, 'BIGLIST150X') });
    assert.strictEqual(r.status, 201);
    assert.strictEqual(r.data.maxSongs, 150, 'Descobriment carrega les 150 cançons');
    r = await call(base, '/api/games', { gameType: 'bingo', ...stub(150, 'BIGLIST150X') });
    assert.strictEqual(r.status, 201);
    const big = r.data.id;
    assert.strictEqual((await call(base, `/api/games/${big}/start`, {})).data.error, 'Encara no hi ha cap jugador connectat');
    assert.strictEqual((await call(base, `/api/games/${big}`, null, 'GET')).data.maxSongs, 90, 'Spotify de 150 → 90 cançons triades');
    r = await call(base, '/api/games', { gameType: 'bingo', ...stub(30, 'SHORTLIST10X') });
    assert.strictEqual(r.status, 201, `el Bingo accepta el llistat (30) i valida en carregar: ${r.data.error}`);
    r = await call(base, `/api/games/${r.data.id}/start`, {});
    assert.strictEqual(r.status, 400);
    assert.match(r.data.error, /entre 25 i 90/, 'en carregar només 10 cançons úniques, el Bingo les rebutja');
    r = await call(base, '/api/games', { gameType: 'bingo', ...stub(40, 'MIDLIST040X') });
    assert.strictEqual(
      (await call(base, `/api/games/${r.data.id}/start`, {})).data.error,
      'Encara no hi ha cap jugador connectat',
      'una playlist dins de rang carrega i arriba a la comprovació de jugadors'
    );

    // Importar no aplica cap rang
    r = await call(base, '/api/playlists/import', { url: 'BIGLIST150X' });
    assert.strictEqual(r.status, 201);
    assert.strictEqual(r.data.songCount, 150);
    console.log('Playlist limits OK');
  } finally {
    server.close();
  }
}
let r;
main().catch(error => {
  console.error(error);
  process.exit(1);
});
