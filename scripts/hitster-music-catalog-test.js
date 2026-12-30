require('./helpers/only-mode')('simple');
process.env.BINGO_MODE = 'simple';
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
  assert.strictEqual(normalizeDocument(files[0]).name, 'Bingo Español');
  assert.strictEqual(normalizeDocument(files[1]).tracks.length, 306);
  assert.throws(
    () => normalizeDocument({ Hitster_bloque: 'X', canciones: [{ ...files[0].canciones[0], spotify_id: 'bad' }] }),
    /spotify_id/
  );
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    let response = await call(base, '/api/hitster/music/import', files[0], 'POST');
    assert.strictEqual(response.status, 201);
    assert.strictEqual(response.data.imported, 225);
    response = await call(base, '/api/hitster/music/import', files[1], 'POST');
    assert.strictEqual(response.status, 201);
    assert.strictEqual(response.data.imported, 306);
    response = await call(base, '/api/hitster/music/blocks');
    assert.deepStrictEqual(response.data.map(item => item.name).sort(), ['Bingo Español', 'Temazos']);
    assert.deepStrictEqual(
      response.data.map(item => item.trackCount).sort((a, b) => a - b),
      [225, 306]
    );
    response = await call(base, '/api/hitster/music/import', { ...files[0], canciones: files[0].canciones.slice(0, 1) }, 'POST');
    assert.strictEqual(response.status, 409);
    const block = (response = await call(base, '/api/hitster/music/blocks'));
    const created = await call(
      base,
      '/api/games',
      {
        gameType: 'hitster-music',
        config: { difficulty: 'expert', songSeconds: 20, blockId: createdBlockId(response.data, 'Bingo Español') },
        players: []
      },
      'POST'
    );
    assert.strictEqual(created.status, 201);
    assert.strictEqual(created.data.gameType, 'hitster-music');
    assert.strictEqual(created.data.config.difficulty, 'expert');
    console.log('Hitster music catalog test OK · JSON, blocs, imports i conflictes');
  } finally {
    server.close();
  }
}
function createdBlockId(blocks, name) {
  return blocks.find(item => item.name === name).id;
}
main().catch(error => {
  console.error(`Hitster music catalog test ERROR: ${error.stack}`);
  process.exitCode = 1;
});
