// Lletra d'una cançó del catàleg BSO: es cerca a LRCLIB i es desa a `song_lyrics` amb la clau de Spotify, que és la que
// fa servir la partida en revelar la ronda. Mai llança: una lletra que falta no ha d'impedir desar l'entrada.
const { ensureLyrics, fetchLrclibById, spotifyLyricsKey } = require('./lyrics');
const { readLyricsCache, writeLyricsCache, deleteLyricsCache } = require('../db/repositories');
const { getSpotifyTrackDetails } = require('../spotify/client');

async function cacheBsoLyrics(spotifyId, organizerId, { getTrack = getSpotifyTrackDetails, ensure = ensureLyrics } = {}) {
  try {
    const track = await getTrack(spotifyId, organizerId);
    if (!track?.title) return null;
    const record = await ensure(
      { spotifyId, title: track.title, artist: track.artist, durationMs: track.durationMs },
      { looseArtist: true }
    );
    return record?.status === 'found' || record?.status === 'not_found' ? record.status : null;
  } catch {
    return null;
  }
}

// Estat de la lletra de cada entrada per al llistat de Settings: 'found', 'not_found' o 'pending' (sense registre; inclou
// les dubtoses que el script no ha escrit). `source` és 'manual' si l'ha triat una persona.
// Instrumental = `not_found` amb font 'instrumental' (la columna `status` de `song_lyrics` només admet found/not_found).
const statusOf = record => (!record ? 'pending' : record.source === 'instrumental' ? 'instrumental' : record.status);

async function lyricsStatuses(spotifyIds) {
  const keys = new Map(spotifyIds.filter(Boolean).map(id => [id, spotifyLyricsKey(id)]));
  const cache = await readLyricsCache([...keys.values()]);
  return new Map([...keys].map(([id, key]) => [id, { status: statusOf(cache.get(key)), source: cache.get(key)?.source || null }]));
}

async function lyricsDetail(spotifyId) {
  const record = (await readLyricsCache([spotifyLyricsKey(spotifyId)])).get(spotifyLyricsKey(spotifyId));
  if (!record) return { status: 'pending', source: null, synced: false, preview: '' };
  const text = String(record.plain || record.syncedLrc || '')
    .replace(/\[[^\]]*\]/g, '')
    .split('\n')
    .filter(line => line.trim())
    .slice(0, 6)
    .join('\n');
  return { status: statusOf(record), source: record.source || null, synced: Boolean(record.syncedLrc), preview: text };
}

// Desa la lletra triada a mà: es torna a llegir de LRCLIB pel seu id. Retorna false si LRCLIB ja no la té.
async function saveManualLyrics(spotifyId, lrclibId, options = {}) {
  const found = await fetchLrclibById(lrclibId, options);
  if (!found) return false;
  await writeLyricsCache(spotifyLyricsKey(spotifyId), found, { source: 'manual' });
  return true;
}

async function markNoLyrics(spotifyId, { instrumental = false } = {}) {
  await writeLyricsCache(
    spotifyLyricsKey(spotifyId),
    { status: 'not_found', syncedLrc: null, plain: null, durationSeconds: null },
    { source: instrumental ? 'instrumental' : 'manual' }
  );
}

const removeLyrics = spotifyId => deleteLyricsCache(spotifyLyricsKey(spotifyId));

module.exports = { cacheBsoLyrics, lyricsStatuses, lyricsDetail, saveManualLyrics, markNoLyrics, removeLyrics };
