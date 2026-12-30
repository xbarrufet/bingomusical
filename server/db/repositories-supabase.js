// Repositoris del mode supabase: només Supabase, sense estat en memòria (la implementació local és a repositories-local.js).
const crypto = require('crypto');
const { supabase } = require('./supabase');
const { configForGame } = require('../games-catalog');
const { loadQueue } = require('./karaoke-queue');
const { normalizeId, hydrateGame, tokenHash, freshLyrics, lyricsFromRow } = require('./repositories-common');

async function findGame(id) {
  const key = normalizeId(id);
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
  const { error } = await supabase
    .from('games')
    .update({ playback: game.playback })
    .eq('id', game.id)
    .eq('playback->>startedAt', String(previousStartedAt));
  if (error) throw error;
}

async function touchParticipant(gameId, playerId, token) {
  const now = new Date().toISOString();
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

async function readLyricsCache(keys) {
  const wanted = [...new Set(keys)];
  const result = new Map();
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
  const result = await supabase.from('groups').insert({ id, host_id: hostId, name: group.name, status: 'lobby' });
  if (result.error) throw result.error;
  return group;
}

async function getGroup(id) {
  const key = String(id).toUpperCase();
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
  const result = await supabase.from('participants').insert({ id: member.id, group_id: group.id, name: member.name });
  if (result.error) throw result.error;
  return member;
}

module.exports = {
  createGroup,
  getGroup,
  addMember,
  readLyricsCache,
  writeLyricsCache,
  findGame,
  saveGame,
  savePlayback,
  listOpenGames,
  touchParticipant
};
