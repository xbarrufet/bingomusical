// Magatzem SQLite del mode local (`node:sqlite`, integrat a Node, sense dependències natives).
// Només el carrega el mode local (vegeu repositories-local.js i tv-sessions-local.js): el mode supabase no el toca mai.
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
   );`,
  `CREATE TABLE users (
     id TEXT PRIMARY KEY,
     username TEXT NOT NULL,
     username_lower TEXT NOT NULL UNIQUE,
     password_hash TEXT NOT NULL,
     created_at INTEGER NOT NULL
   );
   CREATE TABLE sessions (
     token_hash TEXT PRIMARY KEY,
     user_id TEXT NOT NULL,
     expires_at INTEGER NOT NULL,
     created_at INTEGER NOT NULL
   );
   CREATE TABLE spotify_credentials (
     organizer_id TEXT PRIMARY KEY,
     client_id TEXT NOT NULL,
     client_secret_encrypted TEXT NOT NULL,
     updated_at TEXT
   );
   CREATE TABLE spotify_connections (
     organizer_id TEXT PRIMARY KEY,
     refresh_token_encrypted TEXT NOT NULL,
     spotify_user_id TEXT,
     scopes TEXT,
     connected_at TEXT,
     updated_at TEXT
   );`,
  `CREATE TABLE IF NOT EXISTS hitster_music_blocks (
     id TEXT PRIMARY KEY,
     name TEXT NOT NULL UNIQUE,
     is_active INTEGER NOT NULL DEFAULT 1,
     created_at TEXT NOT NULL,
     updated_at TEXT NOT NULL
   );
   CREATE TABLE IF NOT EXISTS hitster_music_tracks (
     id TEXT PRIMARY KEY,
     block_id TEXT NOT NULL,
     spotify_id TEXT NOT NULL,
     track_title TEXT NOT NULL,
     artist_name TEXT NOT NULL,
     artist_type TEXT NOT NULL,
     release_year INTEGER NOT NULL,
     musicbrainz_id TEXT,
     source_status TEXT,
     manual_review INTEGER,
     confidence REAL,
     source TEXT,
     is_active INTEGER NOT NULL DEFAULT 1,
     created_at TEXT NOT NULL,
     updated_at TEXT NOT NULL,
     UNIQUE(block_id, spotify_id),
     FOREIGN KEY(block_id) REFERENCES hitster_music_blocks(id)
   );`,
  // Catàleg pla de Hits: s'elimina el concepte de bloc. Les taules originals es conserven com a `_legacy` (rollback).
  // Per cada spotify_id guanya la cançó confirmada manualment; si no, la més recent; desempat: la més antiga creada.
  `ALTER TABLE hitster_music_blocks RENAME TO hitster_music_blocks_legacy;
   ALTER TABLE hitster_music_tracks RENAME TO hitster_music_tracks_legacy;
   CREATE TABLE hitster_music_tracks (
     id TEXT PRIMARY KEY,
     spotify_id TEXT NOT NULL UNIQUE,
     track_title TEXT NOT NULL,
     artist_name TEXT NOT NULL,
     artist_type TEXT NOT NULL,
     release_year INTEGER NOT NULL,
     musicbrainz_id TEXT,
     source_status TEXT,
     manual_review INTEGER,
     confidence REAL,
     source TEXT,
     is_active INTEGER NOT NULL DEFAULT 1,
     created_at TEXT NOT NULL,
     updated_at TEXT NOT NULL
   );
   INSERT INTO hitster_music_tracks
     (id, spotify_id, track_title, artist_name, artist_type, release_year, musicbrainz_id, source_status, manual_review, confidence, source, is_active, created_at, updated_at)
   SELECT id, spotify_id, track_title, artist_name, artist_type, release_year, musicbrainz_id, source_status, manual_review, confidence, source, is_active, created_at, updated_at
   FROM (
     SELECT *, ROW_NUMBER() OVER (
       PARTITION BY spotify_id
       ORDER BY (manual_review = 1 AND source_status = 'confirmed') DESC, updated_at DESC, created_at ASC, id ASC
     ) AS rn
     FROM hitster_music_tracks_legacy
   )
   WHERE rn = 1;`,
  // Hits: `hitster-custom` passa a `hitster-hits` (partides desades) i el catàleg plàn a `hitster_hits_tracks`.
  // Les taules `_legacy` conserven el seu nom. Repetir-la no canvia res (l'UPDATE no troba files).
  `UPDATE games SET data = json_set(data, '$.gameType', 'hitster-hits') WHERE json_extract(data, '$.gameType') = 'hitster-custom';
   ALTER TABLE hitster_music_tracks RENAME TO hitster_hits_tracks;`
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
    throw new Error(`El mode local necessita Node 22.13 o superior (node:sqlite): ${error.message}`, { cause: error });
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

// Sense historial: s'esborren les partides acabades i les no modificades des de fa massa temps, i les sessions de
// Karaoke d'una versió anterior (el tipus ja no existeix i es llegirien com un Bingo sense cartrons).
function purgeGames(now = Date.now()) {
  return open()
    .prepare("DELETE FROM games WHERE status = 'finished' OR updated_at < ? OR json_extract(data, '$.gameType') = 'karaoke'")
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

function deleteLyrics(key) {
  open().prepare('DELETE FROM lyrics_cache WHERE key = ?').run(key);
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

// Usuaris i sessions (mode local) ----------------------------------------------

function createUser(user) {
  open()
    .prepare('INSERT INTO users (id, username, username_lower, password_hash, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(user.id, user.username, user.username.toLowerCase(), user.passwordHash, Date.now());
}

const userRow = row => (row ? { id: row.id, username: row.username, passwordHash: row.password_hash } : null);

function findUserByName(username) {
  return userRow(open().prepare('SELECT * FROM users WHERE username_lower = ?').get(String(username).toLowerCase()));
}

function findUserById(id) {
  return userRow(open().prepare('SELECT * FROM users WHERE id = ?').get(String(id)));
}

function createSession(tokenHash, userId, expiresAt) {
  open()
    .prepare('INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)')
    .run(tokenHash, userId, expiresAt, Date.now());
}

// Retorna l'usuari de la sessió vigent o null.
function findSessionUser(tokenHash, now = Date.now()) {
  const row = open().prepare('SELECT user_id FROM sessions WHERE token_hash = ? AND expires_at > ?').get(tokenHash, now);
  return row ? findUserById(row.user_id) : null;
}

function deleteSession(tokenHash) {
  open().prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
}

function purgeSessions(now = Date.now()) {
  return open().prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now).changes;
}

function loadTvSessions() {
  return open().prepare('SELECT data FROM tv_sessions').all().map(parse);
}

function loadHitsterHitsTracks() {
  return open().prepare('SELECT * FROM hitster_hits_tracks').all();
}

function saveHitsterHitsTrack(row) {
  open()
    .prepare(
      `INSERT OR REPLACE INTO hitster_hits_tracks
       (id, spotify_id, track_title, artist_name, artist_type, release_year, musicbrainz_id, source_status, manual_review, confidence, source, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      row.id,
      row.spotify_id,
      row.track_title,
      row.artist_name,
      row.artist_type,
      row.release_year,
      row.musicbrainz_id || null,
      row.source_status || null,
      row.manual_review === null || row.manual_review === undefined ? null : row.manual_review ? 1 : 0,
      row.confidence ?? null,
      row.source || null,
      row.is_active === false ? 0 : 1,
      row.created_at,
      row.updated_at
    );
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
  deleteLyrics,
  clearLyrics,
  saveTvSession,
  deleteTvSession,
  purgeTvSessions,
  loadTvSessions,
  createUser,
  findUserByName,
  findUserById,
  createSession,
  findSessionUser,
  deleteSession,
  purgeSessions,
  loadHitsterHitsTracks,
  saveHitsterHitsTrack
};
