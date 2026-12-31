const { body, send, logRouteError } = require('../response');
const { requireOrganizer } = require('../auth/organizer-auth');
const store = require('../db/hitster-soundtracks');
const { getSpotifyTrackDetails, spotifyTrackId } = require('../spotify/client');
const { cleanAlbumQuery, searchTmdb, tmdbDraft } = require('../services/tmdb-service');
const { normalizeInput, toRow, validationError } = require('../services/hitster-soundtrack-service');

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
    if (req.method === 'GET' && !id) {
      return send(
        res,
        200,
        await store.list({
          mediaType: url.searchParams.get('mediaType') || '',
          active: activeFilter(url),
          search: url.searchParams.get('search') || ''
        })
      );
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
      return send(res, 201, await store.create(row));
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
