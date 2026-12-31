require('./helpers/only-mode')('local');
process.env.BINGO_MODE = 'local';
process.env.NODE_ENV = 'test';
const assert = require('assert');
const http = require('http');
const fs = require('fs');
const { normalizeDocument } = require('../server/services/hitster-music-service');
const { handleHttpRequest } = require('../server/http');
const server = http.createServer(handleHttpRequest);
async function call(base, path, payload, method = 'GET') {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: payload === undefined ? {} : { 'Content-Type': 'application/json' },
    body: payload === undefined ? undefined : JSON.stringify(payload)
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
  const files = ['HITSTER_-_Bingo_Español.json', 'HITSTER_TEMAZOS.json'].map(name =>
    JSON.parse(fs.readFileSync(`scripts/fixtures/${name}`))
  );
  // Els fixtures conserven el format antic per blocs: s'aplanen i es dedupliquen per spotify_id.
  const flat = [...new Map(files.flatMap(file => file.canciones).map(item => [item.spotify_id, item])).values()];
  assert.strictEqual(normalizeDocument(flat).tracks.length, flat.length);
  assert.throws(() => normalizeDocument({ Hitster_bloque: 'X', canciones: [] }), /array/);
  assert.throws(() => normalizeDocument([]), /array/);
  assert.throws(() => normalizeDocument([{ ...flat[0], spotify_id: 'bad' }]), /spotify_id/);
  assert.throws(() => normalizeDocument([flat[0], flat[0]]), /Duplicat/);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    let response = await call(base, '/api/hitster/music/import', flat, 'POST');
    assert.strictEqual(response.status, 201);
    assert.strictEqual(response.data.imported, flat.length);
    response = await call(base, '/api/hitster/music/import', flat.slice(0, 1), 'POST');
    assert.strictEqual(response.status, 409);
    response = await call(base, '/api/hitster/music/import', [{ ...flat[0], spotify_id: 'bad' }], 'POST');
    assert.strictEqual(response.status, 400);
    response = await call(base, '/api/hitster/music/tracks');
    assert.strictEqual(response.data.length, flat.length);
    assert.ok(!('blockId' in response.data[0]), 'les cançons ja no tenen bloc');
    const first = response.data[0];
    response = await call(base, `/api/hitster/music/tracks?search=${encodeURIComponent(first.trackTitle)}`);
    assert.ok(response.data.some(item => item.id === first.id));
    response = await call(base, `/api/hitster/music/tracks/${first.id}`, { isActive: false }, 'PATCH');
    assert.strictEqual(response.data.isActive, false);
    response = await call(base, '/api/hitster/music/tracks?active=false');
    assert.deepStrictEqual(
      response.data.map(item => item.id),
      [first.id]
    );
    // Sense blocs a l'API ni joc Hitster musical
    response = await call(base, '/api/hitster/music/blocks');
    assert.notStrictEqual(response.status, 200);
    response = await call(
      base,
      '/api/games',
      { gameType: 'hitster-music', config: { difficulty: 'basic', songSeconds: 20 }, players: [] },
      'POST'
    );
    assert.strictEqual(response.status, 400);
    console.log('Hitster hits catalog test OK · import pla, conflictes, cerca i sense blocs');
  } finally {
    server.close();
  }
}
main().catch(error => {
  console.error(`Hitster music catalog test ERROR: ${error.stack}`);
  process.exitCode = 1;
});
