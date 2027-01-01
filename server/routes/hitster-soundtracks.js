const { body, send, logRouteError } = require('../response');
const { requireOrganizer } = require('../auth/organizer-auth');
const store = require('../db/hitster-soundtracks');
const { getSpotifyTrackDetails, spotifyTrackId } = require('../spotify/client');
const { cleanAlbumQuery, searchTmdb, tmdbDraft } = require('../services/tmdb-service');
const { normalizeInput, toRow, validationError } = require('../services/hitster-soundtrack-service');
const { cacheBsoLyrics, lyricsStatuses, lyricsDetail, saveManualLyrics, markNoLyrics, removeLyrics } = require('../lyrics/bso-lyrics');
const { searchLrclib } = require('../lyrics/lyrics');

function errorResponse(res, error, index = null) {
  if (error?.code === 'validation_error')
    return send(res, 400, { error: error.message, code: error.code, field: error.field, ...(index === null ? {} : { index }) });
  if (store.isDuplicate(error))
    return send(res, 409, {
      error: 'Ja existeix una entrada amb aquest spotify_id',
      code: 'spotify_id_conflict',
      ...(index === null ? {} : { index })
    });
  if (error?.code === '23505')
    return send(res, 409, {
      error: 'Ja existeix una entrada amb aquest spotify_id',
      code: 'spotify_id_conflict',
      ...(index === null ? {} : { index })
    });
  if (error?.code === 'spotify_not_connected')
    return send(res, 409, { error: 'Connecta primer Spotify per consultar cançons', code: 'spotify_not_connected' });
  if (error?.code === 'tmdb_not_configured' || error?.code === 'tmdb_unavailable') {
    logRouteError(error, error.status || 502);
    return send(res, error.status || 502, { error: error.message, code: error.code });
  }
  logRouteError(error, 500);
  return send(res, 500, { error: error?.message || 'No s’ha pogut actualitzar el catàleg Hitster', code: 'hitster_catalog_error' });
}

function activeFilter(url) {
  const value = url.searchParams.get('active');
  return value === 'all' ? 'all' : value === 'false' ? false : true;
}

async function handle(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean);
  const id = parts[3];
  const organizer = await requireOrganizer(req, res);
  if (!organizer) return true;
  try {
    // Alta guiada: cançó de Spotify (i entrada existent), cerca a TMDB i esborrany de detalls.
    if (req.method === 'GET' && id === 'lookup') {
      const spotifyId = spotifyTrackId(url.searchParams.get('spotify'));
      if (!spotifyId) throw validationError('spotify', 'No és un codi, URI o URL de cançó de Spotify');
      const track = await getSpotifyTrackDetails(spotifyId, organizer.id);
      if (!track) return send(res, 404, { error: 'Spotify no troba aquesta cançó', code: 'spotify_track_not_found' });
      return send(res, 200, {
        track: {
          spotifyId: track.id,
          trackTitle: track.title,
          artist: track.artist,
          albumTitle: track.albumTitle,
          popularity: track.popularity,
          image: track.image
        },
        query: cleanAlbumQuery(track.albumTitle, track.title),
        existing: await store.findBySpotifyId(track.id)
      });
    }
    if (req.method === 'GET' && id === 'tmdb' && parts[4] === 'search')
      return send(res, 200, await searchTmdb(url.searchParams.get('query')));
    if (req.method === 'GET' && id === 'tmdb' && parts[4] === 'details')
      return send(res, 200, await tmdbDraft(url.searchParams.get('type'), url.searchParams.get('id')));
    // Revisió manual de la lletra d'una entrada (Settings).
    if (id && parts[4] === 'lyrics') {
      const entry = await store.getById(id);
      if (!entry) return send(res, 404, { error: 'Entrada Hitster no trobada', code: 'not_found' });
      if (req.method === 'GET' && !parts[5]) return send(res, 200, await lyricsDetail(entry.spotifyId));
      if (req.method === 'GET' && parts[5] === 'search') {
        const track = url.searchParams.get('track') || entry.trackTitle;
        const candidates = await searchLrclib({ track, artist: url.searchParams.get('artist') || '' }).catch(error => {
          if (error.rateLimited) return null;
          throw error;
        });
        if (!candidates)
          return send(res, 429, { error: 'LRCLIB limita les peticions; torna-ho a provar en uns segons', code: 'lyrics_rate_limited' });
        return send(res, 200, { candidates });
      }
      if (req.method === 'PUT' && !parts[5]) {
        const payload = await body(req);
        if (payload.status === 'not_found' || payload.status === 'instrumental') {
          await markNoLyrics(entry.spotifyId, { instrumental: payload.status === 'instrumental' });
          return send(res, 200, await lyricsDetail(entry.spotifyId));
        }
        if (!(await saveManualLyrics(entry.spotifyId, payload.lrclibId)))
          return send(res, 404, { error: 'LRCLIB no té aquesta lletra', code: 'lyrics_not_found' });
        return send(res, 200, await lyricsDetail(entry.spotifyId));
      }
      if (req.method === 'DELETE' && !parts[5]) {
        await removeLyrics(entry.spotifyId);
        return send(res, 200, await lyricsDetail(entry.spotifyId));
      }
      return false;
    }
    if (req.method === 'GET' && !id) {
      const items = await store.list({
        mediaType: url.searchParams.get('mediaType') || '',
        active: activeFilter(url),
        search: url.searchParams.get('search') || ''
      });
      // Estat de la lletra de cada entrada (una sola consulta); si falla, el llistat es serveix igualment sense.
      const statuses = await lyricsStatuses(items.map(item => item.spotifyId)).catch(() => new Map());
      const withLyrics = items.map(item => ({
        ...item,
        lyrics: statuses.get(item.spotifyId)?.status || null,
        lyricsSource: statuses.get(item.spotifyId)?.source || null
      }));
      const wanted = url.searchParams.get('lyrics');
      return send(res, 200, wanted ? withLyrics.filter(item => item.lyrics === wanted) : withLyrics);
    }
    if (req.method === 'GET' && id) {
      const item = await store.getById(id);
      return item ? send(res, 200, item) : send(res, 404, { error: 'Entrada Hitster no trobada', code: 'not_found' });
    }
    if (req.method === 'POST' && id === 'import') {
      const payload = await body(req);
      const entries = Array.isArray(payload) ? payload : [payload];
      if (!entries.length) throw validationError('entry', 'L’array no pot estar buit');
      const rows = [];
      for (let index = 0; index < entries.length; index++) {
        try {
          rows.push(toRow(normalizeInput(entries[index], { source: 'import' })));
        } catch (error) {
          return errorResponse(res, error, index);
        }
      }
      const imported = await store.importRows(rows);
      return send(res, 201, { imported: imported.length, entries: imported });
    }
    if (req.method === 'POST' && !id) {
      const row = toRow(normalizeInput(await body(req)));
      const created = await store.create(row);
      // La lletra es cerca en segon pla: no retarda el desat i, si LRCLIB falla, es carregarà en revelar la ronda.
      void cacheBsoLyrics(row.spotify_id, organizer.id);
      return send(res, 201, created);
    }
    if (req.method === 'PATCH' && id) {
      const payload = await body(req);
      const patch = normalizeInput(payload, { partial: true });
      if (Object.prototype.hasOwnProperty.call(payload, 'is_active') || Object.prototype.hasOwnProperty.call(payload, 'isActive')) {
        const isActive = payload.is_active ?? payload.isActive;
        if (typeof isActive !== 'boolean') throw validationError('is_active', 'Ha de ser un boolean');
        patch.is_active = isActive;
      }
      if (!Object.keys(patch).length) throw validationError('entry', 'No hi ha cap camp per actualitzar');
      const updated = await store.update(id, toRow(patch));
      return updated ? send(res, 200, updated) : send(res, 404, { error: 'Entrada Hitster no trobada', code: 'not_found' });
    }
    return false;
  } catch (error) {
    return errorResponse(res, error);
  }
}

module.exports = { handle };
