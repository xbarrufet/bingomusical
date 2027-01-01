require('./helpers/only-mode')('local');
process.env.BINGO_MODE = 'local';
process.env.NODE_ENV = 'test';

const assert = require('assert');
const http = require('http');
const movie = require('../public/playlists/game_movies.json')[0];
const series = require('../public/playlists/game_series.json')[0];
const { normalizeInput } = require('../server/services/hitster-soundtrack-service');
const { handleHttpRequest } = require('../server/http');

const { register } = require('../server/auth/local-auth');
const server = http.createServer(handleHttpRequest);
process.env.SPOTIFY_TEST_ACCESS_TOKEN = 'test-token';
const { token } = register({ username: 'organitzador', password: 'contrasenya-segura' });

async function call(base, path, payload, method = 'GET') {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(payload === undefined ? {} : { 'Content-Type': 'application/json' }) },
    body: payload === undefined ? undefined : JSON.stringify(payload)
  });
  const raw = await response.text();
  return { status: response.status, data: raw ? JSON.parse(raw) : {} };
}

async function main() {
  assert.strictEqual(normalizeInput(movie).media_type, 'movie');
  assert.strictEqual(normalizeInput(movie).title, 'The Bodyguard');
  assert.strictEqual(normalizeInput(series).media_type, 'series');
  assert.strictEqual(normalizeInput(series).release_year, 1983);

  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const settingsPage = await fetch(`${base}/settings`);
    assert.strictEqual(settingsPage.status, 200);
    assert.match(await settingsPage.text(), /<script type="module" src="\/js\/main\.js"><\/script>/);

    let response = await call(base, '/api/hitster/soundtracks/import', [movie, series], 'POST');
    assert.strictEqual(response.status, 201);
    assert.strictEqual(response.data.imported, 2);
    assert.strictEqual(response.data.entries[0].mediaType, 'movie');
    assert.strictEqual(response.data.entries[1].mediaType, 'series');

    response = await call(base, '/api/hitster/soundtracks');
    assert.strictEqual(response.status, 200);
    assert.strictEqual(response.data.length, 2);

    response = await call(base, '/api/hitster/soundtracks/import', [movie, { ...series, spotify_id: 'invalid' }], 'POST');
    assert.strictEqual(response.status, 400);
    response = await call(base, '/api/hitster/soundtracks');
    assert.strictEqual(response.data.length, 2, 'el lote inválido no debe insertar parcialmente');

    response = await call(base, '/api/hitster/soundtracks/import', movie, 'POST');
    assert.strictEqual(response.status, 409);

    const id = (await call(base, '/api/hitster/soundtracks')).data[0].id;
    response = await call(base, `/api/hitster/soundtracks/${id}`, { isActive: false }, 'PATCH');
    assert.strictEqual(response.status, 200);
    response = await call(base, '/api/hitster/soundtracks');
    assert.strictEqual(response.data.length, 1);
    response = await call(base, '/api/hitster/soundtracks?active=all');
    assert.strictEqual(response.data.length, 2);
    response = await call(base, `/api/hitster/soundtracks/${id}`, { isActive: true }, 'PATCH');
    assert.strictEqual(response.status, 200);
    const before = (await call(base, '/api/hitster/soundtracks?active=all')).data.find(item => item.id === id);
    response = await call(
      base,
      `/api/hitster/soundtracks/${id}`,
      { track_title: 'Editada', localized_title: null, release_year: null, is_active: true },
      'PATCH'
    );
    assert.strictEqual(response.status, 200);
    assert.strictEqual(response.data.trackTitle, 'Editada');
    assert.strictEqual(response.data.localizedTitle, null);
    assert.strictEqual(response.data.releaseYear, null);
    assert.strictEqual(response.data.title, before.title);
    assert.strictEqual(response.data.spotifyId, before.spotifyId);
    response = await call(base, `/api/hitster/soundtracks/${id}`, { title: ' ' }, 'PATCH');
    assert.strictEqual(response.status, 400);
    response = await call(base, '/api/hitster/soundtracks?mediaType=movie');
    assert.strictEqual(response.data.length, 1);

    // Alta guiada: Spotify i TMDB simulats; les crides al servidor local passen sense tocar.
    const realFetch = global.fetch;
    const NEW_ID = 'NEWTRACK00001';
    global.fetch = async (target, options) => {
      const u = new URL(target);
      if (u.hostname === '127.0.0.1') return realFetch(target, options);
      if (u.hostname === 'api.spotify.com') {
        const spotifyId = u.pathname.split('/').pop();
        return Response.json({
          id: spotifyId,
          uri: `spotify:track:${spotifyId}`,
          name: 'I Will Always Love You',
          popularity: 80,
          artists: [{ name: 'Whitney Houston' }],
          album: { name: 'The Bodyguard (Original Motion Picture Soundtrack)', release_date: '1992-11-17', images: [] }
        });
      }
      if (u.hostname === 'lrclib.net') {
        const item = {
          id: 77,
          trackName: 'I Will Always Love You',
          artistName: 'Whitney Houston',
          albumName: 'X',
          duration: 273,
          instrumental: false,
          syncedLyrics: '[00:01.00] If I should stay',
          plainLyrics: 'If I should stay\nI would only be in your way'
        };
        if (u.pathname === '/api/search')
          return Response.json([item, { ...item, id: 78, syncedLyrics: null, plainLyrics: null }, { ...item, id: 79, instrumental: true }]);
        if (u.pathname === '/api/get/77') return Response.json(item);
      }
      if (u.pathname === '/3/search/multi')
        return Response.json({ results: [{ id: 619, media_type: 'movie', title: 'The Bodyguard', release_date: '1992-11-25' }] });
      if (u.pathname === '/3/movie/619')
        return Response.json({
          id: 619,
          title: u.searchParams.get('language') === 'es-ES' ? 'Guardaespaldas' : 'The Bodyguard',
          release_date: '1992-11-25',
          poster_path: '/bodyguard.jpg',
          credits: { crew: [{ job: 'Director', name: 'Mick Jackson' }], cast: [{ name: 'Kevin Costner', character: 'Frank Farmer' }] }
        });
      return new Response('{}', { status: 404 });
    };
    try {
      // Amb BINGO_TEST_AUTH_BYPASS (CI) tota petició compta com a organitzador de prova
      if (!process.env.BINGO_TEST_AUTH_BYPASS)
        assert.strictEqual((await fetch(`${base}/api/hitster/soundtracks/lookup?spotify=x`)).status, 401, 'sense sessió');
      response = await call(base, '/api/hitster/soundtracks/lookup?spotify=no%20es%20un%20id');
      assert.strictEqual(response.status, 400);
      response = await call(
        base,
        `/api/hitster/soundtracks/lookup?spotify=${encodeURIComponent(`https://open.spotify.com/track/${NEW_ID}?si=1`)}`
      );
      assert.strictEqual(response.status, 200);
      assert.strictEqual(response.data.track.albumTitle, 'The Bodyguard (Original Motion Picture Soundtrack)');
      assert.strictEqual(response.data.query, 'The Bodyguard');
      assert.strictEqual(response.data.existing, null);
      const track = response.data.track;
      response = await call(base, `/api/hitster/soundtracks/lookup?spotify=${movie.spotify_id}`);
      assert.ok(response.data.existing, 'avisa que la cançó ja és al catàleg');

      delete process.env.TMDB_API_KEY;
      response = await call(base, '/api/hitster/soundtracks/tmdb/search?query=The%20Bodyguard');
      assert.strictEqual(response.status, 503);
      assert.strictEqual(response.data.code, 'tmdb_not_configured');
      process.env.TMDB_API_KEY = 'k'.repeat(32);
      response = await call(base, '/api/hitster/soundtracks/tmdb/search?query=The%20Bodyguard');
      assert.strictEqual(response.data[0].tmdbId, 619);
      response = await call(base, '/api/hitster/soundtracks/tmdb/details?type=movie&id=619');
      assert.strictEqual(response.status, 200);
      const draft = response.data;
      assert.strictEqual(draft.localized_title, 'Guardaespaldas');
      assert.strictEqual(draft.poster_path, '/bodyguard.jpg', 'l’esborrany de TMDB inclou el pòster');
      assert.strictEqual((await call(base, '/api/hitster/soundtracks/tmdb/details?type=person&id=1')).status, 400);

      // Entrada nova: POST amb les dades de Spotify i TMDB
      const entry = {
        ...draft,
        spotify_id: track.spotifyId,
        track_title: track.trackTitle,
        album_title: track.albumTitle,
        popularity: track.popularity
      };
      const before = (await call(base, '/api/hitster/soundtracks?active=all')).data.length;
      response = await call(base, '/api/hitster/soundtracks', entry, 'POST');
      assert.strictEqual(response.status, 201);
      assert.strictEqual(response.data.tmdbId, 619);
      assert.strictEqual(response.data.posterPath, '/bodyguard.jpg', 'l’alta guarda el pòster');
      assert.deepStrictEqual(response.data.cast, [{ actor: 'Kevin Costner', personaje: 'Frank Farmer' }]);
      const createdId = response.data.id;

      // Existent: es desactiva, es torna a importar i s'actualitza la mateixa entrada sense perdre l'estat
      await call(base, `/api/hitster/soundtracks/${createdId}`, { isActive: false }, 'PATCH');
      response = await call(base, `/api/hitster/soundtracks/lookup?spotify=${NEW_ID}`);
      assert.strictEqual(response.data.existing.id, createdId);
      response = await call(
        base,
        `/api/hitster/soundtracks/${createdId}`,
        { ...entry, title: 'The Bodyguard (editat)', popularity: 55 },
        'PATCH'
      );
      assert.strictEqual(response.status, 200);
      assert.strictEqual(response.data.title, 'The Bodyguard (editat)');
      assert.strictEqual(response.data.posterPath, '/bodyguard.jpg', 'reimportar conserva el pòster');
      assert.strictEqual(response.data.popularity, 55);
      assert.strictEqual(response.data.isActive, false, 'conserva is_active');
      assert.strictEqual((await call(base, '/api/hitster/soundtracks?active=all')).data.length, before + 1, 'sense duplicats');
      response = await call(base, `/api/hitster/soundtracks/${createdId}`, { poster_path: '/nou.jpg' }, 'PATCH');
      assert.strictEqual(response.data.posterPath, '/nou.jpg');
      response = await call(base, `/api/hitster/soundtracks/${createdId}`, { poster_path: 'http://x/y.jpg' }, 'PATCH');
      assert.strictEqual(response.status, 400, 'només s’accepten rutes parcials de TMDB');
      await call(base, `/api/hitster/soundtracks/${createdId}`, { poster_path: '/bodyguard.jpg' }, 'PATCH');

      // Revisió manual de la lletra: estat al llistat, cerca, desar per id, marcar sense lletra i esborrar
      const lyricsUrl = `/api/hitster/soundtracks/${id}/lyrics`;
      const listed = async query => (await call(base, `/api/hitster/soundtracks?active=all${query}`)).data;
      assert.strictEqual((await listed('')).find(item => item.id === id).lyrics, 'pending', 'sense registre = pendent');
      response = await call(base, lyricsUrl);
      assert.strictEqual(response.data.status, 'pending');
      response = await call(base, `${lyricsUrl}/search?track=I%20Will%20Always%20Love%20You&artist=Whitney`);
      assert.strictEqual(response.status, 200);
      assert.deepStrictEqual(
        response.data.candidates.map(item => item.id),
        [77],
        'només candidats amb lletra'
      );
      assert.match(response.data.candidates[0].preview, /If I should stay/);
      response = await call(base, lyricsUrl, { lrclibId: 999 }, 'PUT');
      assert.strictEqual(response.status, 404, 'una lletra que LRCLIB no té no es desa');
      response = await call(base, lyricsUrl, { lrclibId: 77 }, 'PUT');
      assert.strictEqual(response.status, 200);
      assert.strictEqual(response.data.status, 'found');
      assert.strictEqual(response.data.source, 'manual');
      assert.strictEqual(response.data.synced, true);
      assert.ok((await listed('&lyrics=found')).some(item => item.id === id));
      assert.ok(!(await listed('&lyrics=pending')).some(item => item.id === id));
      response = await call(base, lyricsUrl, { status: 'not_found' }, 'PUT');
      assert.strictEqual(response.data.status, 'not_found');
      assert.strictEqual((await listed('')).find(item => item.id === id).lyrics, 'not_found');
      response = await call(base, lyricsUrl, { status: 'instrumental' }, 'PUT');
      assert.strictEqual(response.data.status, 'instrumental');
      assert.strictEqual(
        (await listed('&lyrics=instrumental')).some(item => item.id === id),
        true
      );
      response = await call(base, lyricsUrl, undefined, 'DELETE');
      assert.strictEqual(response.data.status, 'pending');
      assert.strictEqual((await call(base, '/api/hitster/soundtracks/inexistent/lyrics')).status, 404);
    } finally {
      global.fetch = realFetch;
      delete process.env.TMDB_API_KEY;
    }
    console.log('Hitster soundtracks test OK · normalització, importació, conflictes, filtres, activació i alta guiada');
  } finally {
    server.close();
  }
}

main().catch(error => {
  console.error(`Hitster soundtracks test ERROR: ${error.stack}`);
  process.exitCode = 1;
});
