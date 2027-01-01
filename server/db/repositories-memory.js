// Repositoris en memòria: partides, grups i cache de lletres en Maps (state.js). És la cache viva que fan servir els serveis
// i l'emmagatzematge quan Supabase no està configurat (com als tests): no s'escriu cap fitxer.
const crypto = require('crypto');
const { games, groups, importedPlaylists } = require('../state');
const { normalizeId, tokenHash, hydrateGame, freshLyrics } = require('./repositories-common');
const { canonicalGameType } = require('../games-catalog');

const lyricsMemoryCache = new Map();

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
async function savePlayback() {}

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
    const record = lyricsMemoryCache.get(key);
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
  return record;
}

async function deleteLyricsCache(key) {
  lyricsMemoryCache.delete(key);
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
