require('./helpers/only-mode')('simple');
process.env.BINGO_MODE = 'simple';
process.env.NODE_ENV = 'test';

const assert = require('assert');
const http = require('http');
const movie = require('../public/playlists/game_movies.json')[0];
const series = require('../public/playlists/game_series.json')[0];
const { normalizeInput } = require('../server/services/hitster-soundtrack-service');
const { handleHttpRequest } = require('../server/http');

const server = http.createServer(handleHttpRequest);

async function call(base, path, payload, method = 'GET') {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: payload === undefined ? {} : { 'Content-Type': 'application/json' },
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
    response = await call(base, '/api/hitster/soundtracks?mediaType=movie');
    assert.strictEqual(response.data.length, 1);
    console.log('Hitster soundtracks test OK · normalització, importació, conflictes, filtres i activació');
  } finally {
    server.close();
  }
}

main().catch(error => {
  console.error(`Hitster soundtracks test ERROR: ${error.stack}`);
  process.exitCode = 1;
});
