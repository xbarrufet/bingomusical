// Prova en procés del tancament de partida: close, 409 en accions i vista finished.
process.env.NODE_ENV = 'test';
process.env.BINGO_TEST_AUTH_BYPASS = '1';
for (const key of ['SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY'])
  process.env[key] = '';

const http = require('http');
const assert = require('assert');
const { handleHttpRequest } = require('../server/http');

const server = http.createServer(handleHttpRequest);

async function call(base, path, body, method = 'POST') {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined
  });
  const raw = await response.text();
  return { status: response.status, data: raw ? JSON.parse(raw) : {} };
}

async function main() {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const playlist = (await call(base, '/api/playlists', null, 'GET')).data.find(item => item.songCount >= 25);
    const id = (await call(base, '/api/games', { playlistId: playlist.id })).data.id;
    assert.strictEqual((await call(base, '/api/games', null, 'GET')).status, 200);
    const { games } = require('../server/state');
    const playingId = (await call(base, '/api/games', { playlistId: playlist.id })).data.id;
    games.get(playingId).status = 'playing';
    const closedPlaying = await call(base, `/api/games/${playingId}/close`);
    assert.strictEqual(closedPlaying.status, 200, 'tancar una partida en joc sense Spotify no ha de fallar');
    assert.strictEqual(closedPlaying.data.status, 'finished');
    const closed = await call(base, `/api/games/${id}/close`);
    assert.strictEqual(closed.status, 200);
    assert.strictEqual(closed.data.status, 'finished');
    assert.strictEqual((await call(base, `/api/games/${id}?view=player`, null, 'GET')).data.status, 'finished');
    for (const action of ['start', 'draw', 'pause', 'resume', 'reveal', 'playlist', 'join', 'mark'])
      assert.strictEqual((await call(base, `/api/games/${id}/${action}`, { name: 'Ana' })).status, 409, action);
    const { listOpenGames, saveGame, findGame } = require('../server/db/repositories');
    const hostId = 'host-test';
    const base0 = {
      groupId: null,
      hostId,
      playlist: { name: 'P', songs: [] },
      cardFields: [],
      drawn: [],
      createdAt: Date.now(),
      players: []
    };
    for (const [gid, status] of [
      ['LOB001', 'lobby'],
      ['PLY001', 'playing'],
      ['FIN001', 'finished']
    ])
      await saveGame({ ...base0, id: gid, groupId: gid, status });
    assert.deepStrictEqual(
      (await listOpenGames(hostId)).map(item => item.id),
      ['PLY001']
    );
    console.log(`Finished game test OK · partida ${id}`);
  } finally {
    server.close();
  }
}
main().catch(error => {
  console.error(error);
  process.exit(1);
});
