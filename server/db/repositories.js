const crypto = require('crypto');
const { games, groups, importedPlaylists } = require('../state');
const { supabase, supabaseConfigured } = require('./supabase');
const { configForGame } = require('../games-catalog');
const { loadQueue } = require('./karaoke-queue');

function normalizeId(id) {
  return String(id || '').toUpperCase();
}
function playlistFromSnapshot(snapshot) {
  return snapshot || { id: 'unknown', name: 'Playlist', songs: [], songCount: 0 };
}

function hydrateGame(gameRow, participantRows, cardRows, drawRows) {
  const gameType = gameRow.game_type || 'bingo';
  const config = configForGame({ gameType, config: gameRow.game_config });
  const cards = new Map(cardRows.map(row => [row.participant_id, row.cells]));
  const draws = drawRows.map(row => ({
    ...(row.song_snapshot || {}),
    playlistNumber: row.playlist_number,
    revealed: row.revealed,
    at: new Date(row.drawn_at).getTime()
  }));
  return {
    id: gameRow.id,
    groupId: gameRow.group_id,
    hostId: gameRow.host_id || null,
    gameType,
    config,
    deviceId: gameRow.game_config?.deviceId || null,
    playlistDisplay: gameRow.game_config?.playlistDisplay || { show: false, onlyDiscovered: false },
    playlist: playlistFromSnapshot(gameRow.playlist_snapshot),
    cardFields: gameRow.card_fields || ['number', 'title', 'artist'],
    maxSongs: playlistFromSnapshot(gameRow.playlist_snapshot).songs?.length || 0,
    status: gameRow.status,
    drawn: draws,
    paused: Boolean(gameRow.paused),
    revealed: Boolean(gameRow.revealed),
    playback: gameRow.playback || null,
    hitster: gameRow.game_config?.hitster || null,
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
            rows: ['hitster-bso', 'hitster-music', 'hitster-custom'].includes(gameType) ? 5 : config.rows,
            columns: ['hitster-bso', 'hitster-music', 'hitster-custom'].includes(gameType) ? 5 : config.columns,
            cells: cards.get(row.id)
          }
        : null
    }))
  };
}

async function findGame(id) {
  const key = normalizeId(id);
  if (!supabaseConfigured) {
    const game = games.get(key);
    if (game)
      game.players.forEach(player => {
        player.connected = Boolean(player.lastSeenAt && Date.now() - player.lastSeenAt < 30000);
      });
    return game;
  }
  const { data: game, error } = await supabase.from('games').select('*').eq('id', key).maybeSingle();
  if (error) throw error;
  if (!game) return null;
  const [group, participants, cards, draws] = await Promise.all([
    supabase.from('groups').select('host_id').eq('id', game.group_id).maybeSingle(),
    supabase.from('participants').select('*').eq('group_id', game.group_id).order('created_at'),
    supabase.from('cards').select('*').eq('game_id', key),
    supabase.from('draws').select('*').eq('game_id', key).order('drawn_at')
  ]);
  for (const result of [group, participants, cards, draws]) if (result.error) throw result.error;
  game.host_id = group.data?.host_id || null;
  const hydrated = hydrateGame(game, participants.data || [], cards.data || [], draws.data || []);
  if (hydrated.gameType === 'karaoke') await loadQueue(hydrated);
  return hydrated;
}

async function saveGame(game) {
  if (!supabaseConfigured) {
    games.set(game.id, game);
    return game;
  }
  const group = await supabase
    .from('groups')
    .upsert({
      id: game.groupId || game.id,
      host_id: game.hostId || null,
      name: game.name || 'Bingo Musical',
      status: game.status === 'lobby' ? 'lobby' : game.status
    })
    .select()
    .single();
  if (group.error) throw group.error;
  const row = await supabase
    .from('games')
    .upsert({
      id: game.id,
      group_id: game.groupId || game.id,
      playlist_id: game.playlist.id,
      playlist_snapshot: game.playlist,
      card_fields: game.cardFields,
      game_type: game.gameType || 'bingo',
      game_config: {
        ...configForGame(game),
        ...(game.playlistDisplay ? { playlistDisplay: game.playlistDisplay } : {}),
        ...(game.deviceId ? { deviceId: game.deviceId } : {}),
        ...(game.hitster ? { hitster: game.hitster } : {}),
        ...(game.musicbrainzContact ? { musicbrainzContact: game.musicbrainzContact } : {})
      },
      status: game.status,
      paused: Boolean(game.paused),
      revealed: Boolean(game.revealed),
      ...(game.playback ? { playback: game.playback } : {}),
      created_at: new Date(game.createdAt).toISOString()
    })
    .select()
    .single();
  if (row.error) throw row.error;
  if (game.players.length) {
    const participants = await supabase.from('participants').upsert(
      game.players.map(player => ({
        id: player.id,
        group_id: game.groupId || game.id,
        name: player.name,
        ...(player.joinTokenHash ? { join_token_hash: player.joinTokenHash } : {})
      }))
    );
    if (participants.error) throw participants.error;
    const cards = game.players
      .filter(player => player.card)
      .map(player => ({ game_id: game.id, participant_id: player.id, cells: player.card.cells }));
    if (cards.length) {
      const result = await supabase.from('cards').upsert(cards, { onConflict: 'game_id,participant_id' });
      if (result.error) throw result.error;
    }
  }
  if (game.drawn.length) {
    const draws = await supabase.from('draws').upsert(
      game.drawn.map(song => ({
        game_id: game.id,
        playlist_number: song.playlistNumber,
        song_snapshot: song,
        revealed: Boolean(song.revealed),
        drawn_at: new Date(song.at || Date.now()).toISOString()
      })),
      { onConflict: 'game_id,playlist_number' }
    );
    if (draws.error) throw draws.error;
  }
  const marks = game.players.flatMap(player =>
    (player.card?.cells || [])
      .filter(cell => cell.marked && !cell.empty)
      .map(cell => ({ game_id: game.id, participant_id: player.id, cell_id: cell.id }))
  );
  if (marks.length) {
    const result = await supabase.from('marks').upsert(marks, { onConflict: 'game_id,participant_id,cell_id' });
    if (result.error) throw result.error;
  }
  return game;
}

async function listOpenGames(hostId) {
  if (!hostId) return [];
  const summary = game => ({
    id: game.id,
    status: game.status,
    createdAt: game.createdAt,
    playerCount: game.players.length,
    drawnCount: game.drawn.length,
    playlistName: game.playlist?.name || '',
    gameType: game.gameType || 'bingo'
  });
  if (!supabaseConfigured)
    return [...games.values()]
      .filter(game => game.hostId === hostId && game.status === 'playing')
      .map(summary)
      .sort((a, b) => b.createdAt - a.createdAt);
  const groupRows = await supabase.from('groups').select('id').eq('host_id', hostId);
  if (groupRows.error) throw groupRows.error;
  const groupIds = (groupRows.data || []).map(row => row.id);
  if (!groupIds.length) return [];
  const gameRows = await supabase
    .from('games')
    .select('id, group_id, status, created_at, playlist_snapshot, game_type')
    .in('group_id', groupIds)
    .eq('status', 'playing')
    .order('created_at', { ascending: false });
  if (gameRows.error) throw gameRows.error;
  const rows = gameRows.data || [];
  if (!rows.length) return [];
  const [participants, draws] = await Promise.all([
    supabase
      .from('participants')
      .select('group_id')
      .in(
        'group_id',
        rows.map(row => row.group_id)
      ),
    supabase
      .from('draws')
      .select('game_id')
      .in(
        'game_id',
        rows.map(row => row.id)
      )
  ]);
  if (participants.error) throw participants.error;
  if (draws.error) throw draws.error;
  const count = (list, key, value) => list.filter(item => item[key] === value).length;
  return rows.map(row => ({
    id: row.id,
    status: row.status,
    createdAt: new Date(row.created_at).getTime(),
    playerCount: count(participants.data || [], 'group_id', row.group_id),
    drawnCount: count(draws.data || [], 'game_id', row.id),
    playlistName: row.playlist_snapshot?.name || '',
    gameType: row.game_type || 'bingo'
  }));
}

// Desa només l'estat de reproducció; si l'inici ha canviat mentrestant (nova cançó) no el trepitja.
async function savePlayback(game, previousStartedAt) {
  if (!supabaseConfigured) return;
  const { error } = await supabase
    .from('games')
    .update({ playback: game.playback })
    .eq('id', game.id)
    .eq('playback->>startedAt', String(previousStartedAt));
  if (error) throw error;
}

function tokenHash(token) {
  return crypto
    .createHash('sha256')
    .update(String(token || ''))
    .digest('hex');
}

async function touchParticipant(gameId, playerId, token) {
  const key = normalizeId(gameId);
  const now = new Date().toISOString();
  if (!supabaseConfigured) {
    const game = games.get(key);
    const player = game?.players.find(item => item.id === playerId);
    if (!player || !player.joinTokenHash || player.joinTokenHash !== tokenHash(token)) return false;
    player.connected = true;
    player.lastSeenAt = Date.now();
    player.connectedAt ||= Date.now();
    return true;
  }
  const participant = await supabase.from('participants').select('join_token_hash').eq('id', playerId).eq('group_id', gameId).maybeSingle();
  if (participant.error) throw participant.error;
  if (!participant.data?.join_token_hash || participant.data.join_token_hash !== tokenHash(token)) return false;
  const result = await supabase
    .from('participants')
    .update({ connected_at: now, last_seen_at: now })
    .eq('id', playerId)
    .eq('group_id', gameId);
  if (result.error) throw result.error;
  return true;
}

// Cache de lletres: Supabase si està configurat, memòria en cas contrari. Les lletres no trobades caduquen.
const NOT_FOUND_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const lyricsMemoryCache = new Map();
function freshLyrics(record) {
  return record && (record.status === 'found' || Date.now() - new Date(record.fetchedAt).getTime() < NOT_FOUND_TTL_MS);
}
function lyricsFromRow(row) {
  return { key: row.key, status: row.status, syncedLrc: row.synced_lrc, plain: row.plain, fetchedAt: row.fetched_at };
}

async function readLyricsCache(keys) {
  const wanted = [...new Set(keys)];
  const result = new Map();
  if (!supabaseConfigured) {
    for (const key of wanted) if (freshLyrics(lyricsMemoryCache.get(key))) result.set(key, lyricsMemoryCache.get(key));
    return result;
  }
  if (!wanted.length) return result;
  const { data, error } = await supabase.from('song_lyrics').select('*').in('key', wanted);
  if (error) throw error;
  for (const row of data || []) {
    const record = lyricsFromRow(row);
    if (freshLyrics(record)) result.set(record.key, record);
  }
  return result;
}

async function writeLyricsCache(key, found) {
  const record = { key, status: found.status, syncedLrc: found.syncedLrc, plain: found.plain, fetchedAt: new Date().toISOString() };
  if (!supabaseConfigured) {
    lyricsMemoryCache.set(key, record);
    return record;
  }
  const { error } = await supabase.from('song_lyrics').upsert({
    key,
    status: found.status,
    synced_lrc: found.syncedLrc,
    plain: found.plain,
    source: 'lrclib',
    duration_seconds: found.durationSeconds,
    fetched_at: record.fetchedAt
  });
  if (error) throw error;
  return record;
}

// Grups (llegat): mateixa estratègia, Supabase o memòria.

async function createGroup(name = 'Nova família', hostId = null) {
  const id = crypto.randomBytes(3).toString('hex').toUpperCase();
  const group = { id, name: String(name).trim() || 'Nova família', members: [], createdAt: Date.now() };
  if (supabaseConfigured) {
    const result = await supabase.from('groups').insert({ id, host_id: hostId, name: group.name, status: 'lobby' });
    if (result.error) throw result.error;
  } else groups.set(id, group);
  return group;
}

async function getGroup(id) {
  const key = String(id).toUpperCase();
  if (!supabaseConfigured) return groups.get(key);
  const group = await supabase.from('groups').select('*').eq('id', key).maybeSingle();
  if (group.error) throw group.error;
  if (!group.data) return null;
  const members = await supabase.from('participants').select('id,name,connected_at,last_seen_at').eq('group_id', key).order('created_at');
  if (members.error) throw members.error;
  return {
    id: group.data.id,
    name: group.data.name,
    status: group.data.status,
    members: (members.data || []).map(member => ({
      id: member.id,
      name: member.name,
      connected: Boolean(member.last_seen_at && Date.now() - new Date(member.last_seen_at).getTime() < 30000)
    })),
    createdAt: new Date(group.data.created_at).getTime()
  };
}
async function addMember(group, name) {
  const member = { id: crypto.randomUUID(), name: String(name).trim() };
  if (supabaseConfigured) {
    const result = await supabase.from('participants').insert({ id: member.id, group_id: group.id, name: member.name });
    if (result.error) throw result.error;
  } else group.members.push(member);
  return member;
}

module.exports = {
  createGroup,
  getGroup,
  addMember,
  readLyricsCache,
  writeLyricsCache,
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
