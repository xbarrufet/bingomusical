const { supabase } = require('./supabase');
const { hitsterMusicBlocks, hitsterMusicTracks } = require('../state');
const crypto = require('crypto');
const { toPublicBlock, toPublicTrack } = require('../services/hitster-music-service');
const { isLocal } = require('../mode');
const sqlite = isLocal ? require('./sqlite') : null;
const isMemory = () => !supabase;

if (sqlite) {
  for (const row of sqlite.loadHitsterMusicBlocks()) hitsterMusicBlocks.set(row.id, { ...row, is_active: Boolean(row.is_active) });
  for (const row of sqlite.loadHitsterMusicTracks())
    hitsterMusicTracks.set(row.id, {
      ...row,
      is_active: Boolean(row.is_active),
      manual_review: row.manual_review === null ? null : Boolean(row.manual_review)
    });
}
const dbError = error => {
  const result = new Error(error?.message || 'No s’ha pogut accedir al catàleg musical');
  result.dbCode = error?.code;
  return result;
};
const isDuplicate = error => error?.dbCode === '23505' || /duplicate key|unique constraint/i.test(error?.message || '');

function memoryBlocks({ active = true } = {}) {
  const blocks = [...hitsterMusicBlocks.values()].filter(
    item => active === 'all' || item.is_active === (active !== false && active !== 'false')
  );
  return blocks
    .map(block => ({
      ...block,
      track_count: [...hitsterMusicTracks.values()].filter(track => track.block_id === block.id && track.is_active).length
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'es'));
}
function persistLocalBlock(row) {
  if (sqlite) sqlite.saveHitsterMusicBlock(row);
}
function persistLocalTrack(row) {
  if (sqlite) sqlite.saveHitsterMusicTrack(row);
}
async function listBlocks({ active = true } = {}) {
  if (isMemory()) return memoryBlocks({ active }).map(toPublicBlock);
  let query = supabase.from('hitster_music_blocks').select('*, hitster_music_tracks(count)').order('name');
  if (active !== 'all') query = query.eq('is_active', active !== false && active !== 'false');
  const { data, error } = await query;
  if (error) throw dbError(error);
  return (data || []).map(row => toPublicBlock({ ...row, track_count: row.hitster_music_tracks?.[0]?.count || 0 }));
}
async function getBlock(id) {
  if (isMemory()) return toPublicBlock(memoryBlocks({ active: 'all' }).find(item => item.id === String(id)) || null);
  const { data, error } = await supabase.from('hitster_music_blocks').select('*, hitster_music_tracks(count)').eq('id', id).maybeSingle();
  if (error) throw dbError(error);
  return data ? toPublicBlock({ ...data, track_count: data.hitster_music_tracks?.[0]?.count || 0 }) : null;
}
async function listTracks({ blockId = '', active = true, search = '' } = {}) {
  const needle = String(search || '').toLowerCase();
  if (isMemory())
    return [...hitsterMusicTracks.values()]
      .filter(
        row =>
          (!blockId || row.block_id === blockId) &&
          (active === 'all' || row.is_active === (active !== false && active !== 'false')) &&
          (!needle || [row.track_title, row.artist_name].some(value => String(value).toLowerCase().includes(needle)))
      )
      .map(toPublicTrack);
  let query = supabase.from('hitster_music_tracks').select('*').order('track_title');
  if (blockId) query = query.eq('block_id', blockId);
  if (active !== 'all') query = query.eq('is_active', active !== false && active !== 'false');
  if (needle) query = query.or(`track_title.ilike.%${needle}%,artist_name.ilike.%${needle}%`);
  const { data, error } = await query;
  if (error) throw dbError(error);
  return (data || []).map(toPublicTrack);
}
async function activeTracks(blockId) {
  return listTracks({ blockId, active: true });
}

async function findTrackBySpotifyId(
  spotifyId,
  { blockName = 'Custom', confirmedOnly = false, allBlocks = false, excludeBlockName = '' } = {}
) {
  const needle = String(spotifyId || '');
  if (!needle) return null;
  if (isMemory()) {
    const blocks = [...hitsterMusicBlocks.values()].filter(
      item => item.is_active !== false && (allBlocks || item.name === blockName) && (!excludeBlockName || item.name !== excludeBlockName)
    );
    const blockIds = new Set(blocks.map(item => item.id));
    const row = [...hitsterMusicTracks.values()].find(
      item =>
        blockIds.has(item.block_id) &&
        item.spotify_id === needle &&
        item.is_active !== false &&
        (!confirmedOnly || (item.manual_review === true && item.source_status === 'confirmed'))
    );
    if (!row || (confirmedOnly && !(row.manual_review === true && row.source_status === 'confirmed'))) return null;
    return toPublicTrack(row);
  }
  if (allBlocks) {
    const blocks = await supabase.from('hitster_music_blocks').select('id, name').eq('is_active', true);
    if (blocks.error) throw dbError(blocks.error);
    const blockIds = (blocks.data || []).filter(block => !excludeBlockName || block.name !== excludeBlockName).map(block => block.id);
    if (!blockIds.length) return null;
    let query = supabase.from('hitster_music_tracks').select('*').in('block_id', blockIds).eq('spotify_id', needle).eq('is_active', true);
    if (confirmedOnly) query = query.eq('manual_review', true).eq('source_status', 'confirmed');
    const { data, error } = await query.limit(1);
    if (error) throw dbError(error);
    return toPublicTrack(data?.[0] || null);
  }
  const blocks = await supabase.from('hitster_music_blocks').select('id').eq('name', blockName).eq('is_active', true).maybeSingle();
  if (blocks.error) throw dbError(blocks.error);
  if (!blocks.data) return null;
  let query = supabase
    .from('hitster_music_tracks')
    .select('*')
    .eq('block_id', blocks.data.id)
    .eq('spotify_id', needle)
    .eq('is_active', true);
  if (confirmedOnly) query = query.eq('manual_review', true).eq('source_status', 'confirmed');
  const { data, error } = await query.maybeSingle();
  if (error) throw dbError(error);
  return toPublicTrack(data);
}

async function upsertCustomTrack(input) {
  const now = new Date().toISOString();
  if (isMemory()) {
    let block = [...hitsterMusicBlocks.values()].find(item => item.name === 'Custom');
    if (!block) {
      block = { id: crypto.randomUUID(), name: 'Custom', is_active: true, created_at: now, updated_at: now };
      hitsterMusicBlocks.set(block.id, block);
      persistLocalBlock(block);
    }
    const existing = [...hitsterMusicTracks.values()].find(item => item.block_id === block.id && item.spotify_id === input.spotify_id);
    const row = {
      id: existing?.id || crypto.randomUUID(),
      block_id: block.id,
      track_title: input.track_title,
      artist_name: input.artist_name,
      artist_type: input.artist_type,
      release_year: input.release_year,
      spotify_id: input.spotify_id,
      musicbrainz_id: input.musicbrainz_id || existing?.musicbrainz_id || null,
      source_status: 'confirmed',
      manual_review: true,
      confidence: input.confidence ?? existing?.confidence ?? null,
      source: 'custom-review',
      is_active: true,
      created_at: existing?.created_at || now,
      updated_at: now
    };
    hitsterMusicTracks.set(row.id, row);
    block.updated_at = now;
    persistLocalBlock(block);
    persistLocalTrack(row);
    return toPublicTrack(row);
  }
  const blockResult = await supabase
    .from('hitster_music_blocks')
    .upsert({ name: 'Custom', is_active: true }, { onConflict: 'name' })
    .select('*')
    .single();
  if (blockResult.error) throw dbError(blockResult.error);
  const row = {
    block_id: blockResult.data.id,
    spotify_id: input.spotify_id,
    track_title: input.track_title,
    artist_name: input.artist_name,
    artist_type: input.artist_type,
    release_year: input.release_year,
    musicbrainz_id: input.musicbrainz_id || null,
    source_status: 'confirmed',
    manual_review: true,
    confidence: input.confidence ?? null,
    source: 'custom-review',
    is_active: true
  };
  const result = await supabase.from('hitster_music_tracks').upsert(row, { onConflict: 'block_id,spotify_id' }).select('*').single();
  if (result.error) throw dbError(result.error);
  return toPublicTrack(result.data);
}
async function importDocument(document) {
  if (isMemory()) {
    let block = [...hitsterMusicBlocks.values()].find(item => item.name === document.name);
    if (!block) {
      block = {
        id: crypto.randomUUID(),
        name: document.name,
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      hitsterMusicBlocks.set(block.id, block);
      persistLocalBlock(block);
    }
    const existing = new Set([...hitsterMusicTracks.values()].filter(item => item.block_id === block.id).map(item => item.spotify_id));
    for (const track of document.tracks)
      if (existing.has(track.spotify_id)) {
        const error = new Error('spotify_id duplicat dins del bloc');
        error.dbCode = '23505';
        throw error;
      }
    const now = new Date().toISOString();
    const stored = document.tracks.map(track => ({
      id: crypto.randomUUID(),
      block_id: block.id,
      ...track,
      is_active: true,
      created_at: now,
      updated_at: now
    }));
    stored.forEach(row => {
      hitsterMusicTracks.set(row.id, row);
      persistLocalTrack(row);
    });
    return { block: toPublicBlock({ ...block, track_count: stored.length }), tracks: stored.map(toPublicTrack) };
  }
  const { data: block, error: blockError } = await supabase
    .from('hitster_music_blocks')
    .upsert({ name: document.name }, { onConflict: 'name' })
    .select('*')
    .single();
  if (blockError) throw dbError(blockError);
  const rows = document.tracks.map(track => ({ block_id: block.id, ...track }));
  const { data, error } = await supabase.from('hitster_music_tracks').insert(rows).select('*');
  if (error) throw dbError(error);
  return { block: toPublicBlock({ ...block, track_count: data.length }), tracks: data.map(toPublicTrack) };
}
async function toggleBlock(id, isActive) {
  if (isMemory()) {
    const row = hitsterMusicBlocks.get(String(id));
    if (!row) return null;
    row.is_active = isActive;
    row.updated_at = new Date().toISOString();
    persistLocalBlock(row);
    return toPublicBlock({
      ...row,
      track_count: [...hitsterMusicTracks.values()].filter(item => item.block_id === row.id && item.is_active).length
    });
  }
  const { data, error } = await supabase
    .from('hitster_music_blocks')
    .update({ is_active: isActive })
    .eq('id', id)
    .select('*')
    .maybeSingle();
  if (error) throw dbError(error);
  return data ? toPublicBlock(data) : null;
}
async function toggleTrack(id, isActive) {
  if (isMemory()) {
    const row = hitsterMusicTracks.get(String(id));
    if (!row) return null;
    row.is_active = isActive;
    row.updated_at = new Date().toISOString();
    persistLocalTrack(row);
    return toPublicTrack(row);
  }
  const { data, error } = await supabase
    .from('hitster_music_tracks')
    .update({ is_active: isActive })
    .eq('id', id)
    .select('*')
    .maybeSingle();
  if (error) throw dbError(error);
  return data ? toPublicTrack(data) : null;
}
module.exports = {
  listBlocks,
  getBlock,
  listTracks,
  activeTracks,
  findTrackBySpotifyId,
  upsertCustomTrack,
  importDocument,
  toggleBlock,
  toggleTrack,
  isDuplicate
};
