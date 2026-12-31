// Magatzem SQLite del mode local: migracions, partides, purga, lletres i sessions de TV.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const sqlite = require('../server/db/sqlite');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bingo-sqlite-'));
const file = path.join(dir, 'sub', 'bingo.sqlite');

try {
  assert.strictEqual(sqlite.databasePath({ BINGO_SQLITE_PATH: '/x/y.sqlite' }), '/x/y.sqlite');
  assert.strictEqual(sqlite.databasePath({ NODE_ENV: 'test' }), ':memory:');
  assert.match(sqlite.databasePath({}), /data[\\/]bingo\.sqlite$/);

  // Creació del directori, migració i versió d'esquema
  const db = sqlite.open(file);
  assert.ok(fs.existsSync(file), 'el fitxer es crea (també el directori)');
  assert.strictEqual(db.prepare('PRAGMA user_version').get().user_version, sqlite.MIGRATIONS.length);

  // Partides: desar, tornar a desar (sobreescriu) i carregar
  const game = { id: 'ABC123', hostId: 'h1', status: 'playing', players: [{ id: 'p1', name: 'Ann' }], rounds: [] };
  sqlite.saveGame(game);
  game.rounds.push({ number: 1 });
  sqlite.saveGame(game);
  const old = { id: 'OLD111', hostId: 'h1', status: 'playing', players: [], rounds: [] };
  sqlite.saveGame(old);
  sqlite.saveGame({ id: 'END222', hostId: 'h1', status: 'finished', players: [], rounds: [] });
  db.prepare('UPDATE games SET updated_at = ? WHERE id = ?').run(Date.now() - sqlite.INACTIVE_GAME_MS - 1000, 'OLD111');
  assert.strictEqual(sqlite.purgeGames(), 2, 'esborra l’acabada i la inactiva');
  assert.deepStrictEqual(
    sqlite.loadGames().map(item => item.id),
    ['ABC123']
  );
  assert.deepStrictEqual(sqlite.loadGames()[0].rounds, [{ number: 1 }]);

  // Lletres
  assert.strictEqual(sqlite.getLyrics('k1'), null);
  sqlite.putLyrics({ key: 'k1', status: 'found', plain: 'hola', fetchedAt: new Date().toISOString() });
  assert.strictEqual(sqlite.getLyrics('k1').plain, 'hola');

  // Sessions de TV: només caduquen les pendents
  sqlite.saveTvSession({ id: 't1', pairCode: 'AAAAAA', gameId: null, expiresAt: new Date(Date.now() - 1000).toISOString() });
  sqlite.saveTvSession({ id: 't2', pairCode: null, gameId: 'ABC123', expiresAt: null });
  assert.strictEqual(sqlite.purgeTvSessions(), 1);
  assert.deepStrictEqual(
    sqlite.loadTvSessions().map(item => item.id),
    ['t2']
  );
  sqlite.deleteTvSession('t2');
  assert.strictEqual(sqlite.loadTvSessions().length, 0);

  // Reobrir el mateix fitxer conserva les dades i no repeteix migracions
  sqlite.close();
  sqlite.open(file);
  assert.strictEqual(sqlite.loadGames().length, 1);
  sqlite.close();

  // El mode supabase no carrega el magatzem SQLite
  const probe = require('child_process').spawnSync(
    process.execPath,
    [
      '-e',
      "require('./server/db/repositories');require('./server/db/tv-sessions');require('./server/db/karaoke-queue');process.exit(Object.keys(require.cache).some(f=>f.endsWith('db/sqlite.js'))?1:0)"
    ],
    {
      cwd: path.join(__dirname, '..'),
      env: { ...process.env, BINGO_MODE: 'supabase', SUPABASE_URL: '', SUPABASE_SECRET_KEY: '', SUPABASE_SERVICE_ROLE_KEY: '' }
    }
  );
  assert.strictEqual(probe.status, 0, 'en mode supabase no es carrega db/sqlite.js');

  console.log('SQLite store test OK · migracions, purga, lletres, sessions de TV i aïllament del mode supabase');
} finally {
  sqlite.close();
  fs.rmSync(dir, { recursive: true, force: true });
}
