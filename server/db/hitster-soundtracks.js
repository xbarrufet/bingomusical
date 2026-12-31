const { supabase } = require('./supabase');
const { hitsterSoundtracks } = require('../state');
const { createId, toPublic } = require('../services/hitster-soundtrack-service');

function isMemory() {
  return !supabase;
}
function dbError(error) {
  const result = new Error(error?.message || 'No s’ha pogut accedir al catàleg Hitster');
  result.dbCode = error?.code;
  return result;
}
function isDuplicate(error) {
  return error?.dbCode === '23505' || /duplicate key|unique constraint/i.test(error?.message || '');
}

function memoryList({ mediaType, active = true, search = '' } = {}) {
  const needle = String(search || '')
    .trim()
    .toLowerCase();
  return [...hitsterSoundtracks.values()]
    .filter(row => {
      if (mediaType && row.media_type !== mediaType) return false;
      if (active !== 'all' && row.is_active !== (active !== false && active !== 'false')) return false;
      if (!needle) return true;
      return [row.track_title, row.title, row.localized_title, row.album_title].some(value =>
        String(value || '')
          .toLowerCase()
          .includes(needle)
      );
    })
    .sort((a, b) => String(a.title).localeCompare(String(b.title), 'es'));
}

async function list(options = {}) {
  if (isMemory()) return memoryList(options).map(toPublic);
  let query = supabase.from('hitster_soundtracks').select('*').order('title', { ascending: true });
  if (options.mediaType) query = query.eq('media_type', options.mediaType);
  if (options.active !== 'all') query = query.eq('is_active', options.active !== false && options.active !== 'false');
  if (options.search) {
    const search = String(options.search)
      .replace(/[%,()]/g, ' ')
      .trim();
    if (search)
      query = query.or(
        `track_title.ilike.%${search}%,title.ilike.%${search}%,localized_title.ilike.%${search}%,album_title.ilike.%${search}%`
      );
  }
  const { data, error } = await query;
  if (error) throw dbError(error);
  return (data || []).map(toPublic);
}

async function getById(id) {
  if (isMemory()) return toPublic(hitsterSoundtracks.get(String(id)) || null);
  const { data, error } = await supabase.from('hitster_soundtracks').select('*').eq('id', id).maybeSingle();
  if (error) throw dbError(error);
  return toPublic(data);
}

async function findBySpotifyId(spotifyId) {
  const needle = String(spotifyId || '');
  if (!needle) return null;
  if (isMemory()) return toPublic([...hitsterSoundtracks.values()].find(row => row.spotify_id === needle) || null);
  const { data, error } = await supabase.from('hitster_soundtracks').select('*').eq('spotify_id', needle).maybeSingle();
  if (error) throw dbError(error);
  return toPublic(data);
}

async function create(row) {
  if (isMemory()) {
    if ([...hitsterSoundtracks.values()].some(item => item.spotify_id === row.spotify_id)) {
      const error = new Error('spotify_id ya existe');
      error.dbCode = '23505';
      throw error;
    }
    const now = new Date().toISOString();
    const stored = { id: createId(), ...row, is_active: true, created_at: now, updated_at: now };
    hitsterSoundtracks.set(stored.id, stored);
    return toPublic(stored);
  }
  const { data, error } = await supabase.from('hitster_soundtracks').insert(row).select('*').single();
  if (error) throw dbError(error);
  return toPublic(data);
}

async function update(id, patch) {
  if (isMemory()) {
    const current = hitsterSoundtracks.get(String(id));
    if (!current) return null;
    if (patch.spotify_id && [...hitsterSoundtracks.values()].some(item => item.id !== String(id) && item.spotify_id === patch.spotify_id)) {
      const error = new Error('spotify_id ya existe');
      error.dbCode = '23505';
      throw error;
    }
    const stored = { ...current, ...patch, updated_at: new Date().toISOString() };
    hitsterSoundtracks.set(String(id), stored);
    return toPublic(stored);
  }
  const { data, error } = await supabase.from('hitster_soundtracks').update(patch).eq('id', id).select('*').maybeSingle();
  if (error) throw dbError(error);
  return toPublic(data);
}

async function importRows(rows) {
  if (isMemory()) {
    const existing = new Set([...hitsterSoundtracks.values()].map(item => item.spotify_id));
    const incoming = new Set();
    for (const row of rows) {
      if (existing.has(row.spotify_id) || incoming.has(row.spotify_id)) {
        const error = new Error('spotify_id duplicado');
        error.dbCode = '23505';
        throw error;
      }
      incoming.add(row.spotify_id);
    }
    const now = new Date().toISOString();
    const stored = rows.map(row => ({ id: createId(), ...row, is_active: true, created_at: now, updated_at: now }));
    stored.forEach(row => hitsterSoundtracks.set(row.id, row));
    return stored.map(toPublic);
  }
  const { data, error } = await supabase.from('hitster_soundtracks').insert(rows).select('*');
  if (error) throw dbError(error);
  return (data || []).map(toPublic);
}

module.exports = { list, getById, findBySpotifyId, create, update, importRows, isDuplicate };
