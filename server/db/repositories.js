// FAÇANA dels repositoris de partides, grups i cache de lletres. Tria la implementació en un sol punt (com
// auth/organizer-auth.js i spotify/credentials.js): Supabase si està configurat, la de memòria si no.
// Les exportacions són les mateixes sigui quina sigui la implementació; els Maps (`games`, `groups`...) són els de state.js.
const { supabaseConfigured } = require('./supabase');
const memory = require('./repositories-memory');
const impl = supabaseConfigured ? require('./repositories-supabase') : memory;

module.exports = {
  createGroup: impl.createGroup,
  getGroup: impl.getGroup,
  addMember: impl.addMember,
  readLyricsCache: impl.readLyricsCache,
  writeLyricsCache: impl.writeLyricsCache,
  deleteLyricsCache: impl.deleteLyricsCache,
  findGame: impl.findGame,
  saveGame: impl.saveGame,
  savePlayback: impl.savePlayback,
  listOpenGames: impl.listOpenGames,
  touchParticipant: impl.touchParticipant,
  lyricsMemoryCache: memory.lyricsMemoryCache,
  games: memory.games,
  groups: memory.groups,
  importedPlaylists: memory.importedPlaylists,
  tokenHash: memory.tokenHash,
  hydrateGame: memory.hydrateGame
};
