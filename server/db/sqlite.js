// Magatzem SQLite del mode simple (`node:sqlite`, integrat a Node, sense dependències natives).
// Només el carrega el mode simple (vegeu repositories-local.js i tv-sessions-local.js): el mode supabase no el toca mai.
// Guarda cada entitat com a JSON en una fila; els Maps en memòria (state.js) continuen sent la cache de lectura.
const fs = require('fs');
const path = require('path');

const INACTIVE_GAME_MS = 7 * 24 * 60 * 60 * 1000;
let db = null;
const lastSaved = new Map();

function databasePath(env = process.env) {
  if (env.BINGO_SQLITE_PATH) return env.BINGO_SQLITE_PATH;
  if (env.NODE_ENV === 'test') return ':memory:';
  return path.join(__dirname, '..', '..', 'data', 'bingo.sqlite');
}

// Migracions numerades: la posició a la llista és la versió (`PRAGMA user_version`). Mai es modifica una migració ja publicada.
const MIGRATIONS = [
  `CREATE TABLE games (
     id TEXT PRIMARY KEY,
     host_id TEXT,
     status TEXT NOT NULL,
     data TEXT NOT NULL,
     updated_at INTEGER NOT NULL
   );
   CREATE TABLE lyrics_cache (
     key TEXT PRIMARY KEY,
     data TEXT NOT NULL,
     fetched_at TEXT NOT NULL
   );
   CREATE TABLE tv_sessions (
     id TEXT PRIMARY KEY,
     expires_at INTEGER,
     data TEXT NOT NULL
   );`
];

function migrate(database) {
  let version = database.prepare('PRAGMA user_version').get().user_version;
  while (version < MIGRATIONS.length) {
    database.exec('BEGIN');
    try {
      database.exec(MIGRATIONS[version]);
      version += 1;
      database.exec(`PRAGMA user_version = ${version}`);
      database.exec('COMMIT');
    } catch (error) {
      database.exec('ROLLBACK');
      throw error;
    }
  }
  return version;
}

// Obre la base una sola vegada. `file` només es passa als tests.
function open(file = databasePath()) {
  if (db) return db;
  let DatabaseSync;
  try {
    ({ DatabaseSync } = require('node:sqlite'));
  } catch (error) {
    throw new Error(`El mode simple necessita Node 22.13 o superior (node:sqlite): ${error.message}`, { cause: error });
  }
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  db = new DatabaseSync(file);
  if (file !== ':memory:') db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;');
  migrate(db);
  return db;
}

// Tanca i oblida la connexió (tests de reinici).
function close() {
  if (db) db.close();
  db = null;
  lastSaved.clear();
}

const parse = row => (row ? JSON.parse(row.data) : null);

// Partides ------------------------------------------------------------------

function saveGame(game) {
  const data = JSON.stringify(game);
  if (lastSaved.get(game.id) === data) return;
  open()
    .prepare('INSERT OR REPLACE INTO games (id, host_id, status, data, updated_at) VALUES (?, ?, ?, ?, ?)')
    .run(game.id, game.hostId || null, game.status, data, Date.now());
  lastSaved.set(game.id, data);
}

// Sense historial: s'esborren les partides acabades i les no modificades des de fa massa temps.
function purgeGames(now = Date.now()) {
  return open()
    .prepare("DELETE FROM games WHERE status = 'finished' OR updated_at < ?")
    .run(now - INACTIVE_GAME_MS).changes;
}

function loadGames() {
  return open().prepare('SELECT data FROM games').all().map(parse);
}

// Cache de lletres -------------------------------------------------------------

function getLyrics(key) {
  return parse(open().prepare('SELECT data FROM lyrics_cache WHERE key = ?').get(key));
}

function putLyrics(record) {
  open()
    .prepare('INSERT OR REPLACE INTO lyrics_cache (key, data, fetched_at) VALUES (?, ?, ?)')
    .run(record.key, JSON.stringify(record), record.fetchedAt);
}

function clearLyrics() {
  open().exec('DELETE FROM lyrics_cache');
}

// Sessions de TV ---------------------------------------------------------------

function saveTvSession(session) {
  const expiresAt = session.expiresAt ? new Date(session.expiresAt).getTime() : null;
  open()
    .prepare('INSERT OR REPLACE INTO tv_sessions (id, expires_at, data) VALUES (?, ?, ?)')
    .run(session.id, expiresAt, JSON.stringify(session));
}

function deleteTvSession(id) {
  open().prepare('DELETE FROM tv_sessions WHERE id = ?').run(String(id));
}

// Només caduquen les sessions pendents (les vinculades no tenen `expires_at`).
function purgeTvSessions(now = Date.now()) {
  return open().prepare('DELETE FROM tv_sessions WHERE expires_at IS NOT NULL AND expires_at <= ?').run(now).changes;
}

function loadTvSessions() {
  return open().prepare('SELECT data FROM tv_sessions').all().map(parse);
}

module.exports = {
  INACTIVE_GAME_MS,
  MIGRATIONS,
  databasePath,
  open,
  close,
  saveGame,
  purgeGames,
  loadGames,
  getLyrics,
  putLyrics,
  clearLyrics,
  saveTvSession,
  deleteTvSession,
  purgeTvSessions,
  loadTvSessions
};
