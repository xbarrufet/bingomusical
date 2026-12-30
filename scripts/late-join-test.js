// Prova en procés (sense Supabase ni Spotify) de l'entrada a una partida ja començada.
process.env.NODE_ENV = 'test';
process.env.BINGO_TEST_AUTH_BYPASS = '1';
for (const key of ['SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY'])
  process.env[key] = '';

const http = require('http');
const assert = require('assert');
const { handleHttpRequest } = require('../server/http');
const { games } = require('../server/state');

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
    const created = (await call(base, '/api/games', { playlistId: playlist.id, cardFields: ['number', 'title', 'artist'] })).data;
    const id = created.id;

    // Lobby: l'Ana entra i marca una casella manualment un cop començada la partida.
    const ana = (await call(base, `/api/games/${id}/join`, { name: 'Ana' })).data;
    assert.ok(ana.joinToken, 'Ana ha de rebre token');
    assert.equal((await call(base, `/api/games/${id}/start`, {})).status, 200, 'start');

    // Simulem cançons ja extretes (sense Spotify).
    const game = games.get(id);
    const anaCells = ana.card ? ana.card : game.players.find(p => p.name === 'Ana').card;
    const songCells = anaCells.cells.filter(cell => !cell.empty);
    const unmarkedOwn = songCells[0];
    const drawnCell = songCells[1];
    game.drawn.push({
      number: 1,
      playlistNumber: drawnCell.number,
      title: drawnCell.title,
      artist: drawnCell.artist,
      at: Date.now(),
      revealed: false
    });
    const manual = await call(base, `/api/games/${id}/mark`, {
      playerId: ana.player.id,
      joinToken: ana.joinToken,
      cellId: unmarkedOwn.id,
      marked: true
    });
    assert.equal(manual.status, 200, 'marca manual');

    // Escenari 2: nom existent -> cartró original, extretes marcades, marca manual conservada.
    const back = await call(base, `/api/games/${id}/join`, { name: 'ana' });
    assert.equal(back.status, 200, 'recuperació per nom');
    assert.equal(back.data.player.id, ana.player.id, 'mateix jugador');
    assert.notEqual(back.data.joinToken, ana.joinToken, 'nou token');
    const byId = new Map(back.data.card.cells.map(cell => [cell.id, cell]));
    assert.ok(byId.get(drawnCell.id).marked, 'cançó extreta marcada');
    assert.ok(byId.get(unmarkedOwn.id).marked, 'marca manual conservada');
    assert.equal(back.data.card.cells.length, anaCells.cells.length, 'mateix cartró');
    assert.equal(
      (await call(base, `/api/games/${id}/heartbeat`, { playerId: ana.player.id, joinToken: ana.joinToken })).status,
      401,
      'token antic invalidat'
    );

    // Escenari 1: nom nou -> cartró aleatori amb les extretes marcades.
    const nou = await call(base, `/api/games/${id}/join`, { name: 'Berta' });
    assert.equal(nou.status, 200, 'jugador nou en partida en curs');
    assert.ok(nou.data.joinToken && nou.data.card, 'token i cartró');
    const drawnNumber = String(drawnCell.number);
    for (const cell of nou.data.card.cells)
      assert.equal(cell.marked, !cell.empty && String(cell.number) === drawnNumber, `marca de ${cell.id}`);

    // Partida plena.
    for (let index = 0; index < 40; index++) {
      await call(base, `/api/games/${id}/join`, { name: `Extra ${index}` });
    }
    assert.equal((await call(base, `/api/games/${id}/join`, { name: 'Sobrant' })).status, 409, 'partida plena');
    console.log('Late join test OK');
  } finally {
    server.close();
  }
}

main().catch(error => {
  console.error(`Late join test ERROR: ${error.message}`);
  process.exitCode = 1;
});
