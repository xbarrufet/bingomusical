// FAÇANA dels repositoris de partides, grups i cache de lletres. Tria la implementació en un sol punt (com
// auth/organizer-auth.js i spotify/credentials.js): Supabase si està configurat, la local (memòria, i SQLite al mode local) si no.
// Les exportacions són les mateixes sigui quina sigui la implementació; els Maps (`games`, `groups`...) són els de state.js.
const { supabaseConfigured } = require('./supabase');
const local = require('./repositories-local');
const impl = supabaseConfigured ? require('./repositories-supabase') : local;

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
  lyricsMemoryCache: local.lyricsMemoryCache,
  games: local.games,
  groups: local.groups,
  importedPlaylists: local.importedPlaylists,
  tokenHash: local.tokenHash,
  hydrateGame: local.hydrateGame
};
