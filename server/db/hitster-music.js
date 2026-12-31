// Catàleg pla de Hits (taula `hitster_music_tracks`): una cançó per `spotify_id`, sense agrupació.
const { supabase } = require('./supabase');
const { hitsterMusicTracks } = require('../state');
const crypto = require('crypto');
const { toPublicTrack } = require('../services/hitster-music-service');
const { isLocal } = require('../mode');
const sqlite = isLocal ? require('./sqlite') : null;
const isMemory = () => !supabase;

if (sqlite) {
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
const duplicateError = () => {
  const error = new Error('spotify_id duplicat al catàleg');
  error.dbCode = '23505';
  return error;
};
const isConfirmed = row => row?.manual_review === true && row?.source_status === 'confirmed';

function persistLocalTrack(row) {
  if (sqlite) sqlite.saveHitsterMusicTrack(row);
}
async function listTracks({ active = true, search = '' } = {}) {
  const needle = String(search || '').toLowerCase();
  if (isMemory())
    return [...hitsterMusicTracks.values()]
      .filter(
        row =>
          (active === 'all' || row.is_active === (active !== false && active !== 'false')) &&
          (!needle || [row.track_title, row.artist_name].some(value => String(value).toLowerCase().includes(needle)))
      )
      .sort((a, b) => a.track_title.localeCompare(b.track_title, 'es'))
      .map(toPublicTrack);
  let query = supabase.from('hitster_music_tracks').select('*').order('track_title');
  if (active !== 'all') query = query.eq('is_active', active !== false && active !== 'false');
  if (needle) query = query.or(`track_title.ilike.%${needle}%,artist_name.ilike.%${needle}%`);
  const { data, error } = await query;
  if (error) throw dbError(error);
  return (data || []).map(toPublicTrack);
}

async function findTrackBySpotifyId(spotifyId, { confirmedOnly = false } = {}) {
  const needle = String(spotifyId || '');
  if (!needle) return null;
  if (isMemory()) {
    const row = [...hitsterMusicTracks.values()].find(item => item.spotify_id === needle && item.is_active !== false);
    return row && (!confirmedOnly || isConfirmed(row)) ? toPublicTrack(row) : null;
  }
  let query = supabase.from('hitster_music_tracks').select('*').eq('spotify_id', needle).eq('is_active', true);
  if (confirmedOnly) query = query.eq('manual_review', true).eq('source_status', 'confirmed');
  const { data, error } = await query.maybeSingle();
  if (error) throw dbError(error);
  return toPublicTrack(data);
}

// Confirma les dades d'una cançó: si ja existeix (referència o confirmada) s'actualitza la mateixa fila.
async function upsertCustomTrack(input) {
  const now = new Date().toISOString();
  if (isMemory()) {
    const existing = [...hitsterMusicTracks.values()].find(item => item.spotify_id === input.spotify_id);
    const row = {
      id: existing?.id || crypto.randomUUID(),
      spotify_id: input.spotify_id,
      track_title: input.track_title,
      artist_name: input.artist_name,
      artist_type: input.artist_type,
      release_year: input.release_year,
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
    persistLocalTrack(row);
    return toPublicTrack(row);
  }
  const row = {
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
  const result = await supabase.from('hitster_music_tracks').upsert(row, { onConflict: 'spotify_id' }).select('*').single();
  if (result.error) throw dbError(result.error);
  return toPublicTrack(result.data);
}

// Importa un lot de cançons de manera atòmica: si algun spotify_id ja existeix no s'escriu res.
async function importTracks(tracks) {
  if (isMemory()) {
    const existing = new Set([...hitsterMusicTracks.values()].map(item => item.spotify_id));
    if (tracks.some(track => existing.has(track.spotify_id))) throw duplicateError();
    const now = new Date().toISOString();
    const stored = tracks.map(track => ({
      id: crypto.randomUUID(),
      ...track,
      is_active: true,
      created_at: now,
      updated_at: now
    }));
    stored.forEach(row => {
      hitsterMusicTracks.set(row.id, row);
      persistLocalTrack(row);
    });
    return { tracks: stored.map(toPublicTrack) };
  }
  const { data, error } = await supabase.from('hitster_music_tracks').insert(tracks).select('*');
  if (error) throw dbError(error);
  return { tracks: data.map(toPublicTrack) };
}
// Actualitza una cançó (patch ja validat). Editar dades la confirma manualment; canviar només l'estat actiu no.
async function updateTrack(id, patch) {
  const dataChanged = Object.keys(patch).some(key => key !== 'is_active');
  const changes = dataChanged ? { ...patch, source_status: 'confirmed', manual_review: true, source: 'manual-edit' } : { ...patch };
  if (isMemory()) {
    const row = hitsterMusicTracks.get(String(id));
    if (!row) return null;
    Object.assign(row, changes, { updated_at: new Date().toISOString() });
    persistLocalTrack(row);
    return toPublicTrack(row);
  }
  const { data, error } = await supabase.from('hitster_music_tracks').update(changes).eq('id', id).select('*').maybeSingle();
  if (error) throw dbError(error);
  return data ? toPublicTrack(data) : null;
}
const toggleTrack = (id, isActive) => updateTrack(id, { is_active: isActive });
module.exports = {
  listTracks,
  findTrackBySpotifyId,
  upsertCustomTrack,
  importTracks,
  toggleTrack,
  updateTrack,
  isDuplicate
};
