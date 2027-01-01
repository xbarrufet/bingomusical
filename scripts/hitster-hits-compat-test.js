// Compatibilitat del canvi de nom `hitster-custom` → `hitster-hits`: les partides desades amb el valor antic es
// llegeixen com a Hits, però no es pot crear cap partida amb el valor antic.
process.env.NODE_ENV = 'test';
process.env.BINGO_TEST_AUTH_BYPASS = '1';
for (const key of ['SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY'])
  process.env[key] = '';
const assert = require('assert');
const http = require('http');
const { canonicalGameType, getGame, isHitster, isHitsterHits, familyOf } = require('../server/games-catalog');
const { hydrateGame } = require('../server/db/repositories-common');
const { lyricsMode } = require('../server/lyrics/lyrics');
const { handleHttpRequest } = require('../server/http');

assert.strictEqual(canonicalGameType('hitster-custom'), 'hitster-hits');
assert.strictEqual(canonicalGameType('hitster-hits'), 'hitster-hits');
assert.strictEqual(canonicalGameType('bingo'), 'bingo');
assert.strictEqual(getGame('hitster-custom'), null, 'el nom antic no és un tipus de joc');
assert.strictEqual(getGame('hitster-hits').name, 'Hitster Hits');

// Una partida desada amb el valor antic es llegeix com a Hits (família, cartró 5×5, configuració i lletra)
const row = {
  id: 'OLD001',
  group_id: 'g',
  game_type: 'hitster-custom',
  game_config: { difficulty: 'expert', songSeconds: 30 },
  status: 'playing',
  created_at: 1
};
const game = hydrateGame(row, [{ id: 'u1', name: 'A' }], [{ participant_id: 'u1', cells: [] }]);
assert.strictEqual(game.gameType, 'hitster-hits');
assert.deepStrictEqual(game.config, { difficulty: 'expert', songSeconds: 30 });
assert.strictEqual(game.players[0].card.rows, 5);
assert.strictEqual(game.players[0].card.columns, 5);
assert.ok(isHitster(game) && isHitsterHits(game) && familyOf(game) === 'hitster');
assert.ok(isHitsterHits({ gameType: 'hitster-custom' }), 'una partida en memòria amb el valor antic també compta com a Hits');
assert.strictEqual(lyricsMode({ gameType: 'hitster-custom', config: { lyrics: 'always' } }), 'after-reveal');
assert.strictEqual(lyricsMode(game), 'after-reveal');

// La creació rebutja el valor antic i el de Hitster musical, ja retirat
const server = http.createServer(handleHttpRequest);
server.listen(0, async () => {
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    for (const gameType of ['hitster-custom', 'hitster-music']) {
      const response = await fetch(`${base}/api/games`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gameType, config: { difficulty: 'basic', songSeconds: 25 }, playlistId: 'llista-generica-1' })
      });
      assert.strictEqual(response.status, 400, `${gameType} ja no es pot crear`);
      assert.match((await response.json()).error, /Joc desconegut/);
    }
    const catalog = await (await fetch(`${base}/api/games/catalog`)).json();
    const ids = catalog.games.map(item => item.id);
    assert.ok(ids.includes('hitster-hits') && !ids.includes('hitster-custom') && !ids.includes('hitster-music'));
    console.log('Hitster Hits compat test OK · alias de lectura, rebuig a la creació i catàleg');
  } catch (error) {
    console.error(`Hitster Hits compat test ERROR: ${error.stack}`);
    process.exitCode = 1;
  } finally {
    server.close();
  }
});
