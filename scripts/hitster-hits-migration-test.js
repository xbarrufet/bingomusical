// Migració SQLite del catàleg de Hits: de blocs a taula plana amb dedupliació per spotify_id.
const assert = require('assert');
const { DatabaseSync } = require('node:sqlite');
const sqlite = require('../server/db/sqlite');

const db = new DatabaseSync(':memory:');
// Base a la versió 3 (esquema per blocs), tal com la tindria un entorn existent.
const BASE = 3;
for (let i = 0; i < BASE; i += 1) db.exec(sqlite.MIGRATIONS[i]);
db.exec(`PRAGMA user_version = ${BASE}`);

const block = (id, name) =>
  db
    .prepare('INSERT INTO hitster_music_blocks (id, name, is_active, created_at, updated_at) VALUES (?, ?, 1, ?, ?)')
    .run(id, name, '2026-01-01', '2026-01-01');
const track = (id, blockId, spotifyId, title, { review = null, status = null, updated = '2026-01-01', created = '2026-01-01' } = {}) =>
  db
    .prepare(
      `INSERT INTO hitster_music_tracks (id, block_id, spotify_id, track_title, artist_name, artist_type, release_year, source_status, manual_review, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'A', 'grupo', 1990, ?, ?, 1, ?, ?)`
    )
    .run(id, blockId, spotifyId, title, status, review, created, updated);

block('b1', 'Temazos');
block('b2', 'Custom');
block('b3', 'Bingo');
track('t1', 'b1', 'AAAAAAAAAAA', 'Ref antiga', { updated: '2026-01-01' });
track('t2', 'b3', 'AAAAAAAAAAA', 'Ref recent', { updated: '2026-03-01' });
track('t3', 'b2', 'AAAAAAAAAAA', 'Confirmada', { review: 1, status: 'confirmed', updated: '2026-02-01' });
track('t4', 'b1', 'BBBBBBBBBBB', 'Només ref antiga', { updated: '2026-01-01' });
track('t5', 'b3', 'BBBBBBBBBBB', 'Només ref recent', { updated: '2026-05-01' });
track('t6', 'b1', 'CCCCCCCCCCC', 'Única');

// Aplicar la migració nova (les posteriors a la base)
const version = sqlite.MIGRATIONS.length;
for (let i = BASE; i < version; i += 1) db.exec(sqlite.MIGRATIONS[i]);

const rows = db.prepare('SELECT * FROM hitster_hits_tracks ORDER BY spotify_id').all();
const distinct = db.prepare('SELECT COUNT(DISTINCT spotify_id) AS n FROM hitster_music_tracks_legacy').get().n;
assert.strictEqual(rows.length, distinct, 'tants registres com spotify_id distints');
assert.deepStrictEqual(
  rows.map(row => [row.spotify_id, row.track_title]),
  [
    ['AAAAAAAAAAA', 'Confirmada'],
    ['BBBBBBBBBBB', 'Només ref recent'],
    ['CCCCCCCCCCC', 'Única']
  ],
  'guanya la confirmada; si no, la més recent'
);
assert.ok(!('block_id' in rows[0]), 'la columna block_id ja no existeix');
assert.strictEqual(db.prepare('SELECT COUNT(*) AS n FROM hitster_music_tracks_legacy').get().n, 6, 'les files originals queden a _legacy');
assert.strictEqual(db.prepare('SELECT COUNT(*) AS n FROM hitster_music_blocks_legacy').get().n, 3);
assert.throws(
  () =>
    db
      .prepare(
        "INSERT INTO hitster_hits_tracks (id, spotify_id, track_title, artist_name, artist_type, release_year, created_at, updated_at) VALUES ('x','CCCCCCCCCCC','d','a','grupo',2000,'x','x')"
      )
      .run(),
  /UNIQUE/,
  'spotify_id únic'
);

// Idempotència amb el camí real (`open` aplica les migracions pendents): reobrir no canvia res
const fs = require('fs');
const os = require('os');
const path = require('path');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bingo-hits-'));
try {
  const file = path.join(dir, 'bingo.sqlite');
  const old = new DatabaseSync(file);
  for (let i = 0; i < BASE; i += 1) old.exec(sqlite.MIGRATIONS[i]);
  old.exec(`PRAGMA user_version = ${BASE}`);
  old
    .prepare('INSERT INTO hitster_music_blocks (id, name, is_active, created_at, updated_at) VALUES (?, ?, 1, ?, ?)')
    .run('b1', 'Temazos', '2026-01-01', '2026-01-01');
  old
    .prepare(
      "INSERT INTO hitster_music_tracks (id, block_id, spotify_id, track_title, artist_name, artist_type, release_year, is_active, created_at, updated_at) VALUES ('t1','b1','AAAAAAAAAAA','X','A','grupo',1990,1,'2026-01-01','2026-01-01')"
    )
    .run();
  old.close();
  const first = sqlite.open(file);
  assert.strictEqual(first.prepare('PRAGMA user_version').get().user_version, version);
  assert.strictEqual(sqlite.loadHitsterHitsTracks().length, 1);
  sqlite.close();
  const second = sqlite.open(file);
  assert.strictEqual(second.prepare('PRAGMA user_version').get().user_version, version);
  assert.strictEqual(sqlite.loadHitsterHitsTracks().length, 1);
  assert.strictEqual(second.prepare('SELECT COUNT(*) AS n FROM hitster_music_tracks_legacy').get().n, 1);
  sqlite.close();
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}

// Renombrat a Hits: una base anterior (catàleg pla i partida `hitster-custom`) migra la taula i el tipus, i repetir-ho no canvia res
{
  const RENAME = sqlite.MIGRATIONS.length - 1;
  const before = new DatabaseSync(':memory:');
  for (let i = 0; i < RENAME; i += 1) before.exec(sqlite.MIGRATIONS[i]);
  before.exec(`PRAGMA user_version = ${RENAME}`);
  before
    .prepare(
      "INSERT INTO hitster_music_tracks (id, spotify_id, track_title, artist_name, artist_type, release_year, created_at, updated_at) VALUES ('r1','RRRRRRRRRRR','T','A','grupo',1990,'2026-01-01','2026-01-01')"
    )
    .run();
  const game = type => JSON.stringify({ id: type, gameType: type, status: 'playing' });
  const saveGame = (id, data) =>
    before.prepare("INSERT INTO games (id, host_id, status, data, updated_at) VALUES (?, 'h', 'playing', ?, 1)").run(id, data);
  saveGame('OLD', game('hitster-custom'));
  saveGame('BSO', game('hitster-bso'));
  before.exec(sqlite.MIGRATIONS[RENAME]);
  const types = Object.fromEntries(
    before
      .prepare("SELECT id, json_extract(data, '$.gameType') AS t FROM games")
      .all()
      .map(row => [row.id, row.t])
  );
  assert.deepStrictEqual(types, { OLD: 'hitster-hits', BSO: 'hitster-bso' }, 'només es migra el tipus antic');
  assert.strictEqual(before.prepare('SELECT COUNT(*) AS n FROM hitster_hits_tracks').get().n, 1, 'el catàleg passa a hitster_hits_tracks');
  assert.throws(() => before.prepare('SELECT * FROM hitster_music_tracks').all(), /no such table/, 'el nom antic ja no existeix');
}
console.log('Hitster hits migration OK');
