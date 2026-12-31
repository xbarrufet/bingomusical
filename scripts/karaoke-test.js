// Prova en procés del mode Karaoke: sessió, cerca, cua (límits i concurrència), «Reprodueix», TV i finalització.
// Spotify i LRCLIB són simulats; l'estat va a memòria (sense Supabase).
process.env.NODE_ENV = 'test';
process.env.BINGO_TEST_AUTH_BYPASS = '1';
for (const key of ['SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY'])
  process.env[key] = '';

const http = require('http');
const assert = require('assert');

// --- Simulacions (abans de carregar res que importi els mòduls de Spotify) ---
const spotify = require('../server/spotify/client');
const track = (n, title, artist = 'Artista') => ({
  id: `TRACK${String(n).padStart(8, '0')}`,
  uri: `spotify:track:TRACK${String(n).padStart(8, '0')}`,
  title,
  artist,
  durationMs: 200000,
  image: null,
  year: '2000'
});
const TRACKS = new Map([1, 2, 3, 4, 5, 6, 7, 8].map(n => [track(n, `Cançó ${n}`).id, track(n, `Cançó ${n}`)]));
const NO_LYRICS = track(7, 'Cançó 7').id;
const LRCLIB_DOWN = track(8, 'Cançó 8').id;
const calls = { search: 0, play: 0, lrclib: 0 };
let playFailures = 0;
spotify.searchSpotifyTracks = async text => {
  calls.search++;
  return [...TRACKS.values()]
    .filter(item => item.title.toLowerCase().includes(String(text).toLowerCase().slice(0, 3)) || true)
    .slice(0, 10);
};
spotify.getSpotifyTrack = async id => TRACKS.get(id) || null;
spotify.playSpotifySong = async (game, song) => {
  calls.play++;
  if (playFailures > 0) {
    playFailures--;
    throw new Error('No hi ha cap dispositiu Spotify actiu');
  }
  return { uri: song.uri, durationMs: song.durationMs, image: null, year: song.year };
};
spotify.pauseSpotify = async () => {};
spotify.resumeSpotify = async () => {};
const realFetch = global.fetch;
global.fetch = (url, options) =>
  String(url).includes('lrclib') ? (calls.lrclib++, Promise.reject(new Error('LRCLIB simulat caigut'))) : realFetch(url, options);

const { handleHttpRequest } = require('../server/http');
const { games } = require('../server/state');
const { lyricsMemoryCache } = require('../server/db/repositories');
const { lyricsKey } = require('../server/lyrics/lyrics');
for (const item of TRACKS.values()) {
  if (item.id === LRCLIB_DOWN) continue;
  const key = lyricsKey(item);
  lyricsMemoryCache.set(
    key,
    item.id === NO_LYRICS
      ? { key, status: 'not_found', syncedLrc: null, plain: null, fetchedAt: new Date().toISOString() }
      : { key, status: 'found', syncedLrc: '[00:01.00] Hola\n[00:05.00] Adéu', plain: 'Hola\nAdéu', fetchedAt: new Date().toISOString() }
  );
}

const server = http.createServer(handleHttpRequest);
async function call(base, path, body, method = 'POST', headers = {}) {
  const response = await realFetch(`${base}${path}`, {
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
const tvHeaders = tv => ({ 'X-TV-Session': tv.sessionId, 'X-TV-Secret': tv.secret });
const id = n => TRACKS.keys().next && [...TRACKS.keys()][n - 1];

async function main() {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const g = path => `/api/games/${game.id}${path}`;
  let game;
  try {
    // --- Sessió: es crea sense playlist, sense cartrons, i no surt al wizard ---
    const catalog = (await call(base, '/api/games/catalog', null, 'GET')).data;
    assert.ok(!catalog.games.some(item => item.id === 'karaoke'), 'Karaoke no és al wizard');
    const created = await call(base, '/api/games', { gameType: 'karaoke' });
    assert.strictEqual(created.status, 201);
    game = created.data;
    assert.deepStrictEqual(
      { type: game.gameType, status: game.status, queue: game.karaoke.queue, max: game.karaoke.maxQueue },
      { type: 'karaoke', status: 'playing', queue: [], max: 5 }
    );
    assert.ok(/^[A-F0-9]{6}$/.test(game.id), 'té codi de sala');
    for (const action of ['draw', 'reveal', 'start', 'playlist'])
      assert.strictEqual((await call(base, g(`/${action}`), {})).status, 400, `${action} no val en Karaoke`);

    // --- Jugadors: entren sense cartró ---
    const join = async name => {
      const r = await call(base, g('/join'), { name });
      assert.strictEqual(r.status, 200);
      assert.strictEqual(r.data.card, null);
      return { id: r.data.player.id, joinToken: r.data.joinToken, name };
    };
    const anna = await join('Anna');
    const pau = await join('Pau');
    const marta = await join('Marta');
    const as = player => ({ playerId: player.id, joinToken: player.joinToken });

    // --- Cerca: sense lletra a la cerca, mínim 2 caràcters, token de jugador i límit ---
    assert.deepStrictEqual((await call(base, g('/karaoke/search?q=a'), null, 'GET')).data.results, []);
    assert.strictEqual(calls.search, 0, 'text curt: cap consulta a Spotify');
    const found = await call(base, g('/karaoke/search?q=canço'), null, 'GET');
    assert.strictEqual(found.status, 200);
    assert.ok(found.data.results.length >= 5 && found.data.results[0].title);
    assert.strictEqual(calls.lrclib, 0, 'la cerca no consulta LRCLIB');
    assert.strictEqual(
      (await call(base, g('/karaoke/search?q=canço'), null, 'GET', { 'X-Player-Id': anna.id, 'X-Join-Token': 'dolent' })).status,
      401
    );
    assert.strictEqual(
      (await call(base, g('/karaoke/search?q=canço'), null, 'GET', { 'X-Player-Id': anna.id, 'X-Join-Token': anna.joinToken })).status,
      200
    );
    let limited = 0;
    for (let i = 0; i < 35; i++)
      if (
        (await call(base, g('/karaoke/search?q=canço'), null, 'GET', { 'X-Player-Id': marta.id, 'X-Join-Token': marta.joinToken }))
          .status === 429
      )
        limited++;
    assert.ok(limited >= 5, 'el límit de cerques per jugador respon 429');

    // --- Peticions: lletra comprovada només en seleccionar; sense lletra no s'afegeix ---
    const lrclibBefore = calls.lrclib;
    let r = await call(base, g('/karaoke/request'), { ...as(anna), trackId: NO_LYRICS });
    assert.strictEqual(r.status, 422);
    assert.strictEqual(r.data.code, 'no_lyrics');
    r = await call(base, g('/karaoke/request'), { ...as(anna), trackId: LRCLIB_DOWN });
    assert.strictEqual(r.status, 503);
    assert.strictEqual(r.data.code, 'lyrics_check_failed');
    assert.ok(calls.lrclib > lrclibBefore, 'en seleccionar sí es consulta LRCLIB');
    assert.strictEqual((await call(base, g('/karaoke/request'), { ...as(anna), trackId: 'INEXISTENT01' })).status, 404);
    assert.strictEqual((await call(base, g('/karaoke/request'), { ...as(anna), trackId: 'no valid' })).status, 404);
    assert.strictEqual(games.get(game.id).karaokeQueue.length, 0, 'cap petició fallida entra a la cua');

    r = await call(base, g('/karaoke/request'), { ...as(anna), trackId: id(1) });
    assert.strictEqual(r.status, 200);
    assert.deepStrictEqual(
      r.data.karaoke.queue.map(item => [item.name, item.title, item.mine]),
      [['Anna', 'Cançó 1', true]]
    );
    assert.ok(
      !JSON.stringify(r.data).includes(anna.joinToken) && !JSON.stringify(r.data.karaoke).includes(anna.id),
      'la cua no exposa tokens ni id de jugador'
    );
    r = await call(base, g('/karaoke/request'), { ...as(anna), trackId: id(2) });
    assert.strictEqual(r.status, 409);
    assert.strictEqual(r.data.code, 'already_requested');
    r = await call(base, g('/karaoke/request'), { trackId: id(2) });
    assert.strictEqual(r.status, 200, 'organitzador sense límit');
    assert.strictEqual((await call(base, g('/karaoke/request'), { trackId: id(3) })).status, 200);
    assert.deepStrictEqual(
      games.get(game.id).karaokeQueue.map(item => item.name),
      ['Anna', 'Organitzador', 'Organitzador'],
      "ordre d'arribada"
    );

    // --- Concurrència: el mateix jugador dues vegades; dos jugadors per una sola plaça ---
    const twice = await Promise.all([
      call(base, g('/karaoke/request'), { ...as(pau), trackId: id(4) }),
      call(base, g('/karaoke/request'), { ...as(pau), trackId: id(5) })
    ]);
    assert.deepStrictEqual(twice.map(item => item.status).sort(), [200, 409], 'una sola petició per jugador');
    assert.strictEqual(games.get(game.id).karaokeQueue.length, 4);
    const lastSlot = await Promise.all([
      call(base, g('/karaoke/request'), { trackId: id(5) }),
      call(base, g('/karaoke/request'), { trackId: id(6) })
    ]);
    assert.deepStrictEqual(lastSlot.map(item => item.status).sort(), [200, 409], 'una plaça, una petició');
    assert.strictEqual(games.get(game.id).karaokeQueue.length, 5);
    r = await call(base, g('/karaoke/request'), { ...as(marta), trackId: id(6) });
    assert.strictEqual(r.status, 409);
    assert.strictEqual(r.data.code, 'queue_full');
    assert.strictEqual(
      (await call(base, g('/karaoke/request'), { trackId: id(6) })).data.code,
      'queue_full',
      "l'organitzador també compta"
    );

    // --- Vistes: pantalla sense identificadors; el jugador veu quina és la seva ---
    const screen = (await call(base, g('?view=screen'), null, 'GET')).data;
    assert.strictEqual(screen.karaoke.queue.length, 5);
    assert.ok(screen.karaoke.queue.every(item => item.mine === undefined && !('participantId' in item)));
    const mine = (await call(base, g(`?view=player&playerId=${pau.id}`), null, 'GET')).data.karaoke.queue.filter(item => item.mine);
    assert.deepStrictEqual(
      mine.map(item => item.name),
      ['Pau']
    );

    // --- Cancel·lació ---
    const queue = () => games.get(game.id).karaokeQueue;
    const annaItem = queue().find(item => item.name === 'Anna');
    const pauItem = queue().find(item => item.name === 'Pau');
    r = await call(base, g('/karaoke/cancel'), { ...as(anna), requestId: pauItem.id });
    assert.strictEqual(r.status, 403);
    assert.strictEqual(queue().length, 5);
    assert.strictEqual(
      (await call(base, g('/karaoke/cancel'), { requestId: pauItem.id })).status,
      200,
      "l'organitzador cancel·la qualsevol"
    );
    assert.strictEqual(
      (await call(base, g('/karaoke/cancel'), { ...as(anna), requestId: annaItem.id })).status,
      200,
      'el jugador cancel·la la seva'
    );
    assert.strictEqual((await call(base, g('/karaoke/cancel'), { requestId: annaItem.id })).status, 404);
    assert.strictEqual(queue().length, 3);
    assert.strictEqual((await call(base, g('/karaoke/request'), { ...as(anna), trackId: id(1) })).status, 200, 'pot tornar a demanar');

    // --- TV: només Reprodueix, pausa i sync ---
    const tv = (await call(base, '/api/tv/sessions')).data;
    assert.strictEqual((await call(base, g('/tv/pair'), { code: tv.code })).status, 200);
    const cancelItem = queue()[0];
    for (const [path, body] of [
      ['/karaoke/cancel', { requestId: cancelItem.id }],
      ['/karaoke/request', { trackId: id(1) }],
      ['/close', {}]
    ])
      assert.strictEqual((await call(base, g(path), body, 'POST', tvHeaders(tv))).status, 403, `TV: ${path}`);

    // --- Reprodueix ---
    const before = queue().length;
    r = await call(base, g('/karaoke/play'), {});
    assert.strictEqual(r.status, 200);
    assert.strictEqual(queue().length, before - 1);
    assert.strictEqual(r.data.drawn.at(-1).title, 'Cançó 2', 'sona la primera de la cua');
    assert.strictEqual(r.data.drawn.at(-1).requestedBy, 'Organitzador');
    assert.strictEqual(r.data.drawn.at(-1).revealed, true);
    assert.strictEqual(r.data.karaoke.current.year, '2000', 'Admin rep l’any per la fitxa comuna');
    assert.strictEqual(r.data.karaoke.current.image, null, 'Admin rep el camp de portada encara que sigui buit');
    const screenNow = (await call(base, g('?view=screen'), null, 'GET')).data;
    assert.strictEqual(screenNow.karaoke.current.title, 'Cançó 2');
    assert.ok(!('year' in screenNow.karaoke.current), 'la pantalla no rep camps addicionals de la fitxa d’Admin');
    assert.ok(screenNow.playback && screenNow.playback.running, 'rellotge en marxa');
    const lyrics = (await call(base, g('/lyrics'), null, 'GET')).data;
    assert.strictEqual(lyrics.available, true);
    assert.strictEqual(lyrics.synced, true, 'lletra sempre visible en Karaoke');
    assert.strictEqual(
      (await call(base, g('/karaoke/cancel'), { requestId: games.get(game.id).rounds.at(-1).extra.karaoke.requestId })).status,
      409,
      'una petició que sona no es cancel·la'
    );
    // La TV reprodueix; una TV d'un joc no.
    r = await call(base, g('/karaoke/play'), {}, 'POST', tvHeaders(tv));
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.data.karaoke.current.title, 'Cançó 3', 'substitueix la cançó que sona');
    assert.strictEqual((await call(base, g('/pause'), {}, 'POST', tvHeaders(tv))).status, 200);
    assert.strictEqual((await call(base, g('/lyrics/offset'), { deltaMs: 500 }, 'POST', tvHeaders(tv))).data.offsetMs, 500);
    r = await call(base, g('/karaoke/play'), {});
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.data.playback.offsetMs, 0, 'la sincronització es reinicia a cada cançó');
    assert.strictEqual((await call(base, g('?view=screen'), null, 'GET')).data.playback.offsetMs, 0);
    // Spotify falla: la petició no es perd.
    const left = queue().length;
    const order = queue().map(item => item.id);
    playFailures = 1;
    assert.ok((await call(base, g('/karaoke/play'), {})).status >= 400);
    assert.strictEqual(queue().length, left, 'la petició torna a la cua');
    assert.deepStrictEqual(
      queue().map(item => item.id),
      order,
      'i conserva el seu lloc'
    );
    // Dues ordres alhora amb una sola petició: només se'n consumeix una.
    while (queue().length > 1) await call(base, g('/karaoke/play'), {});
    const playsBefore = calls.play;
    const both = await Promise.all([call(base, g('/karaoke/play'), {}), call(base, g('/karaoke/play'), {}, 'POST', tvHeaders(tv))]);
    assert.deepStrictEqual(both.map(item => item.status).sort(), [200, 409]);
    assert.strictEqual(calls.play, playsBefore + 1);
    r = await call(base, g('/karaoke/play'), {});
    assert.strictEqual(r.status, 409);
    assert.strictEqual(r.data.code, 'queue_empty');

    // --- Una TV d'un Bingo no pot reproduir de cua ---
    const playlist = (await call(base, '/api/playlists', null, 'GET')).data.find(item => item.songCount >= 25);
    const bingo = (await call(base, '/api/games', { gameType: 'discovery', playlistId: playlist.id })).data;
    const tv2 = (await call(base, '/api/tv/sessions')).data;
    await call(base, `/api/games/${bingo.id}/tv/pair`, { code: tv2.code });
    assert.strictEqual((await call(base, `/api/games/${bingo.id}/karaoke/play`, {}, 'POST', tvHeaders(tv2))).status, 403);
    assert.strictEqual(
      (await call(base, `/api/games/${bingo.id}/karaoke/request`, { trackId: id(1) })).status,
      400,
      'no és una sessió de Karaoke'
    );

    // --- Partides obertes i finalització ---
    games.get(game.id).hostId = 'organizer';
    const openGames = await require('../server/db/repositories').listOpenGames('organizer');
    assert.ok(
      openGames.some(item => item.id === game.id && item.gameType === 'karaoke'),
      'la sessió oberta es pot recuperar i surt com a Karaoke'
    );
    await call(base, g('/karaoke/request'), { ...as(anna), trackId: id(1) });
    assert.strictEqual((await call(base, g('/close'), {})).status, 200);
    r = await call(base, g('/karaoke/request'), { ...as(pau), trackId: id(1) });
    assert.strictEqual(r.status, 409);
    assert.strictEqual(r.data.code, 'game_finished');
    assert.strictEqual((await call(base, g('/karaoke/search?q=canço'), null, 'GET')).data.code, 'game_finished');
    assert.strictEqual((await call(base, g('/karaoke/play'), {})).data.code, 'game_finished');
    console.log('Karaoke OK');
  } finally {
    server.close();
  }
}
main().catch(error => {
  console.error(error);
  process.exit(1);
});
