// Peces compartides per les dues implementacions dels repositoris (supabase i local): identificadors, hidratació de
// partides des de files de Supabase, hash dels tokens de jugador i regles de caducitat de la cache de lletres.
const crypto = require('crypto');
const { configForGame, canonicalGameType } = require('../games-catalog');
const { normalizeRoundStatus } = require('../rounds');

function normalizeId(id) {
  return String(id || '').toUpperCase();
}

function playlistFromSnapshot(snapshot) {
  return snapshot || { id: 'unknown', name: 'Playlist', songs: [], songCount: 0 };
}

function hydrateGame(gameRow, participantRows, cardRows) {
  const gameType = canonicalGameType(gameRow.game_type || 'bingo');
  const config = configForGame({ gameType, config: gameRow.game_config });
  const playlist = playlistFromSnapshot(gameRow.playlist_snapshot);
  const cards = new Map(cardRows.map(row => [row.participant_id, row.cells]));
  return normalizeRoundStatus({
    id: gameRow.id,
    groupId: gameRow.group_id,
    hostId: gameRow.host_id || null,
    gameType,
    config,
    deviceId: gameRow.game_config?.deviceId || null,
    playlistDisplay: gameRow.game_config?.playlistDisplay || { show: false, onlyDiscovered: false },
    playlist,
    cardFields: gameRow.card_fields || ['number', 'title', 'artist'],
    maxSongs: playlist.songs?.length || Number(playlist.songCount) || 0,
    status: gameRow.status,
    rounds: Array.isArray(gameRow.rounds) ? gameRow.rounds : [],
    paused: Boolean(gameRow.paused),
    playback: gameRow.playback || null,
    hitster: gameRow.game_config?.hitster || null,
    finalResults: gameRow.game_config?.finalResults || null,
    musicbrainzContact: gameRow.game_config?.musicbrainzContact || null,
    createdAt: new Date(gameRow.created_at).getTime(),
    players: participantRows.map(row => ({
      id: row.id,
      name: row.name,
      connected: Boolean(row.last_seen_at && Date.now() - new Date(row.last_seen_at).getTime() < 30000),
      connectedAt: row.connected_at ? new Date(row.connected_at).getTime() : null,
      lastSeenAt: row.last_seen_at ? new Date(row.last_seen_at).getTime() : null,
      joinTokenHash: row.join_token_hash || null,
      card: cards.has(row.id)
        ? {
            playerId: row.id,
            rows: ['hitster-bso', 'hitster-hits'].includes(gameType) ? 5 : config.rows,
            columns: ['hitster-bso', 'hitster-hits'].includes(gameType) ? 5 : config.columns,
            cells: cards.get(row.id)
          }
        : null
    }))
  });
}

function tokenHash(token) {
  return crypto
    .createHash('sha256')
    .update(String(token || ''))
    .digest('hex');
}

// Cache de lletres: les lletres no trobades caduquen, excepte les amb clau de Spotify (`spotify:<id>`): el catàleg BSO es
// precarrega amb un script, i una cançó sense lletra (p. ex. una partitura) no s'ha de tornar a buscar.
const NOT_FOUND_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const neverExpires = record => String(record.key || '').startsWith('spotify:');
function freshLyrics(record) {
  return (
    record && (record.status === 'found' || neverExpires(record) || Date.now() - new Date(record.fetchedAt).getTime() < NOT_FOUND_TTL_MS)
  );
}
function lyricsFromRow(row) {
  return { key: row.key, status: row.status, syncedLrc: row.synced_lrc, plain: row.plain, source: row.source, fetchedAt: row.fetched_at };
}

module.exports = { normalizeId, playlistFromSnapshot, hydrateGame, tokenHash, NOT_FOUND_TTL_MS, freshLyrics, lyricsFromRow };
