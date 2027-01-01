// Repositoris locals: partides, grups i cache de lletres en Maps en memòria (state.js). En mode local, a més,
// cada canvi es desa a SQLite (sqlite.js) i en arrencar es carreguen les partides existents. Fora del mode local
// (mode supabase sense Supabase configurat, com als tests) no hi ha cap fitxer: només memòria.
const crypto = require('crypto');
const { games, groups, importedPlaylists } = require('../state');
const { isLocal } = require('../mode');
const { normalizeId, tokenHash, hydrateGame, freshLyrics } = require('./repositories-common');
const { canonicalGameType } = require('../games-catalog');
const { normalizeRoundStatus } = require('../rounds');

const store = isLocal ? require('./sqlite') : null;

// Buidar la cache en memòria buida també la de SQLite (és com la fan servir els tests per partir de zero).
class LyricsCache extends Map {
  clear() {
    super.clear();
    if (store) store.clearLyrics();
  }
}
const lyricsMemoryCache = new LyricsCache();

if (store) {
  store.purgeGames();
  for (const game of store.loadGames()) {
    if (game.gameType) game.gameType = canonicalGameType(game.gameType);
    normalizeRoundStatus(game);
    games.set(game.id, game);
  }
}

const persist = game => {
  if (store) store.saveGame(game);
};

async function findGame(id) {
  const game = games.get(normalizeId(id));
  if (game)
    game.players.forEach(player => {
      player.connected = Boolean(player.lastSeenAt && Date.now() - player.lastSeenAt < 30000);
    });
  return game;
}

async function saveGame(game) {
  games.set(game.id, game);
  persist(game);
  return game;
}

async function listOpenGames(hostId) {
  if (!hostId) return [];
  const summary = game => ({
    id: game.id,
    status: game.status,
    createdAt: game.createdAt,
    playerCount: game.players.length,
    drawnCount: game.rounds?.length || 0,
    playlistName: game.playlist?.name || '',
    gameType: canonicalGameType(game.gameType || 'bingo')
  });
  return [...games.values()]
    .filter(game => game.hostId === hostId && game.status === 'playing')
    .map(summary)
    .sort((a, b) => b.createdAt - a.createdAt);
}

// L'estat de reproducció viu dins de la partida: es desa amb ella.
async function savePlayback(game) {
  persist(game);
}

async function touchParticipant(gameId, playerId, token) {
  const game = games.get(normalizeId(gameId));
  const player = game?.players.find(item => item.id === playerId);
  if (!player || !player.joinTokenHash || player.joinTokenHash !== tokenHash(token)) return false;
  player.connected = true;
  player.lastSeenAt = Date.now();
  player.connectedAt ||= Date.now();
  return true;
}

async function readLyricsCache(keys) {
  const result = new Map();
  for (const key of new Set(keys)) {
    let record = lyricsMemoryCache.get(key);
    if (!record && store) {
      record = store.getLyrics(key);
      if (record) lyricsMemoryCache.set(key, record);
    }
    if (freshLyrics(record)) result.set(key, record);
  }
  return result;
}

async function writeLyricsCache(key, found, { source = 'lrclib' } = {}) {
  const record = {
    key,
    status: found.status,
    syncedLrc: found.syncedLrc,
    plain: found.plain,
    source,
    fetchedAt: new Date().toISOString()
  };
  lyricsMemoryCache.set(key, record);
  if (store) store.putLyrics(record);
  return record;
}

async function deleteLyricsCache(key) {
  lyricsMemoryCache.delete(key);
  if (store) store.deleteLyrics(key);
  return true;
}

// Grups (llegat): només memòria.
async function createGroup(name = 'Nova família') {
  const id = crypto.randomBytes(3).toString('hex').toUpperCase();
  const group = { id, name: String(name).trim() || 'Nova família', members: [], createdAt: Date.now() };
  groups.set(id, group);
  return group;
}

async function getGroup(id) {
  return groups.get(String(id).toUpperCase());
}

async function addMember(group, name) {
  const member = { id: crypto.randomUUID(), name: String(name).trim() };
  group.members.push(member);
  return member;
}

module.exports = {
  createGroup,
  getGroup,
  addMember,
  readLyricsCache,
  writeLyricsCache,
  deleteLyricsCache,
  lyricsMemoryCache,
  games,
  groups,
  importedPlaylists,
  findGame,
  saveGame,
  savePlayback,
  listOpenGames,
  touchParticipant,
  tokenHash,
  hydrateGame
};
