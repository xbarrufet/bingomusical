// Mode en memòria: no toca la base de dades de Supabase configurada a config.env.
for (const key of ['SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY']) process.env[key] = '';
const assert = require('assert');
const { spawn } = require('child_process');
const { getGame, publicCatalog } = require('../server/games-catalog');
const { createCard } = require('../server/game');
const { hydrateGame } = require('../server/db/repositories');

const bingo = getGame('bingo');
const check = (input, songCount) => bingo.validate(bingo.normalizeConfig(input), { songCount }).map(error => error.field);

function unit() {
  assert.deepStrictEqual(bingo.normalizeConfig({}), { rows: 3, columns: 9, numbersPerRow: 5, lyrics: 'after-reveal' });
  assert.deepStrictEqual(getGame('carrera').normalizeConfig({}), { lyrics: 'after-reveal', limitMode: 'points', limit: 100 });
  assert.deepStrictEqual(check({}), []);
  assert.deepStrictEqual(check({ columns: 5, numbersPerRow: 6 }), ['numbersPerRow']);
  assert.deepStrictEqual(check({ rows: 1 }), ['numbersPerRow']);
  assert.deepStrictEqual(check({ rows: 'x' }), ['rows']);
  assert.deepStrictEqual(check({ columns: '' }), []);
  assert.deepStrictEqual(check({ rows: 9 }), ['rows']);
  assert.deepStrictEqual(check({}, 8), ['playlist']);
  assert.deepStrictEqual(check({ rows: 4, columns: 8, numbersPerRow: 4 }, 30), []);
  assert.strictEqual(getGame('hitster').available, false);
  assert.ok(getGame('hitster').validate({}).length);
  assert.strictEqual(getGame('xxx'), null);
  const catalog = publicCatalog();
  assert.strictEqual(catalog.games.find(game => game.id === 'bingo').available, true);
  assert.strictEqual(
    catalog.games.some(game => game.id === 'hitster'),
    false
  );
  assert.strictEqual(catalog.games.find(game => game.id === 'hitster-hits').available, true);
  assert.strictEqual(catalog.games.find(game => game.id === 'carrera').available, true);

  const songs = Array.from({ length: 60 }, (_, index) => ({ title: `T${index}`, artist: 'A', number: index + 1 }));
  const build = config => createCard({ id: 'X', gameType: 'bingo', config, playlist: { songs }, drawn: [] }, 'p1');
  for (const [rows, columns, numbersPerRow] of [
    [4, 8, 4],
    [3, 9, 5],
    [2, 5, 5],
    [6, 15, 3]
  ]) {
    const card = build({ rows, columns, numbersPerRow });
    assert.strictEqual(card.rows, rows);
    assert.strictEqual(card.columns, columns);
    assert.strictEqual(card.cells.length, rows * columns);
    for (let row = 0; row < rows; row++)
      assert.strictEqual(
        card.cells.filter(cell => cell.row === row && !cell.empty).length,
        numbersPerRow,
        `fila ${row} de ${rows}x${columns}x${numbersPerRow}`
      );
  }
  assert.strictEqual(build(undefined).cells.length, 27);

  const row = { id: 'G', group_id: 'G', status: 'lobby', created_at: new Date().toISOString(), playlist_snapshot: { id: 'p', songs: [] } };
  const participants = [{ id: 'u1', name: 'A' }];
  const cards = [{ participant_id: 'u1', cells: [] }];
  const legacy = hydrateGame(row, participants, cards, []);
  assert.strictEqual(legacy.gameType, 'bingo');
  assert.deepStrictEqual(legacy.config, { rows: 3, columns: 9, numbersPerRow: 5, lyrics: 'after-reveal' });
  assert.strictEqual(legacy.players[0].card.rows, 3);
  const custom = hydrateGame(
    { ...row, game_type: 'bingo', game_config: { rows: 4, columns: 8, numbersPerRow: 4 } },
    participants,
    cards,
    []
  );
  assert.deepStrictEqual(custom.config, { rows: 4, columns: 8, numbersPerRow: 4, lyrics: 'after-reveal' });
  assert.strictEqual(custom.players[0].card.rows, 4);
  assert.strictEqual(custom.players[0].card.columns, 8);
}

const port = 3106;
const base = `http://127.0.0.1:${port}`;
async function call(path, options = {}) {
  const response = await fetch(`${base}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json' },
    body: options.body && JSON.stringify(options.body)
  });
  const data = await response.json().catch(() => ({}));
  return { status: response.status, data };
}

async function integration() {
  const server = spawn(process.execPath, ['server.js'], {
    env: {
      ...process.env,
      PORT: String(port),
      NODE_ENV: 'test',
      BINGO_TEST_AUTH_BYPASS: '1',
      SUPABASE_URL: '',
      SUPABASE_SECRET_KEY: '',
      SUPABASE_SERVICE_ROLE_KEY: ''
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('El servidor no ha arrencat')), 8000);
      server.stdout.on('data', chunk => {
        if (chunk.toString().includes('Bingo Musical disponible')) {
          clearTimeout(timer);
          resolve();
        }
      });
      server.on('error', reject);
    });
    const catalog = await call('/api/games/catalog');
    assert.strictEqual(catalog.status, 200);
    assert.strictEqual(
      catalog.data.games.some(game => game.id === 'hitster'),
      false
    );
    assert.strictEqual(catalog.data.games.find(game => game.id === 'hitster-hits').available, true);
    const playlist = (await call('/api/playlists')).data.find(item => item.songCount >= 30);
    assert.ok(playlist, 'cal una playlist local amb 30 cançons');
    const create = body => call('/api/games', { method: 'POST', body: { playlistId: playlist.id, players: ['Prova'], ...body } });

    const byDefault = await create({});
    assert.strictEqual(byDefault.status, 201, JSON.stringify(byDefault.data));
    assert.strictEqual(byDefault.data.gameType, 'bingo');
    assert.deepStrictEqual(byDefault.data.config, { rows: 3, columns: 9, numbersPerRow: 5, lyrics: 'after-reveal' });

    const custom = await create({ gameType: 'bingo', config: { rows: 4, columns: 8, numbersPerRow: 4 } });
    assert.strictEqual(custom.status, 201);
    assert.deepStrictEqual(custom.data.config, { rows: 4, columns: 8, numbersPerRow: 4, lyrics: 'after-reveal' });
    const joined = await call(`/api/games/${custom.data.id}/join`, { method: 'POST', body: { playerId: 'p1' } });
    assert.strictEqual(joined.data.card.cells.length, 32);
    assert.strictEqual(joined.data.card.rows, 4);
    assert.strictEqual((await call(`/api/games/${custom.data.id}?view=player`)).data.config.columns, 8);

    const lobby = await create({ players: [], config: { rows: 2, columns: 6, numbersPerRow: 4 } });
    const guest = await call(`/api/games/${lobby.data.id}/join`, { method: 'POST', body: { name: 'Anna' } });
    assert.strictEqual(guest.status, 200);
    assert.strictEqual(guest.data.card, null);
    assert.strictEqual((await call(`/api/games/${lobby.data.id}/start`, { method: 'POST', body: {} })).status, 200);
    const rejoined = await call(`/api/games/${lobby.data.id}/join`, {
      method: 'POST',
      body: { name: 'Anna', playerId: guest.data.player.id, joinToken: guest.data.joinToken }
    });
    assert.strictEqual(rejoined.data.card.cells.length, 12);
    assert.strictEqual(rejoined.data.card.cells.filter(cell => !cell.empty).length, 8);
    const defaultStart = await create({ players: [] });
    const defaultGuest = await call(`/api/games/${defaultStart.data.id}/join`, { method: 'POST', body: { name: 'Bernat' } });
    await call(`/api/games/${defaultStart.data.id}/start`, { method: 'POST', body: {} });
    const defaultCard = await call(`/api/games/${defaultStart.data.id}/join`, {
      method: 'POST',
      body: { name: 'Bernat', playerId: defaultGuest.data.player.id, joinToken: defaultGuest.data.joinToken }
    });
    assert.strictEqual(defaultCard.data.card.cells.length, 27);

    assert.strictEqual((await create({ gameType: 'hitster' })).status, 400);
    assert.strictEqual((await create({ gameType: 'nope' })).status, 400);
    const bad = await create({ config: { columns: 5, numbersPerRow: 6 } });
    assert.strictEqual(bad.status, 400);
    assert.strictEqual(bad.data.field, 'numbersPerRow');
    assert.strictEqual((await create({ config: { rows: 7 } })).status, 400);
  } finally {
    server.kill('SIGTERM');
  }
}

(async () => {
  unit();
  console.log('Unit OK');
  await integration();
  console.log('Wizard config test OK');
})().catch(error => {
  console.error(`Wizard config test ERROR: ${error.stack || error.message}`);
  process.exitCode = 1;
});
