const crypto = require('crypto');

const REQUIRED = ['media_type', 'spotify_id', 'track_title', 'title'];
const MEDIA_TYPES = new Set(['movie', 'series']);

function firstDefined(...values) {
  return values.find(value => value !== undefined && value !== null && value !== '');
}

function normalizeArray(value, field) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) throw validationError(field, 'Ha de ser un array');
  return value;
}

function validationError(field, message) {
  const error = new Error(`${field}: ${message}`);
  error.code = 'validation_error';
  error.field = field;
  return error;
}

function normalizeInput(input, { source = 'normalized', partial = false } = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw validationError('entry', 'Ha de ser un objeto JSON');
  const mediaType = firstDefined(
    input.media_type,
    input.mediaType,
    input.tmdb_tipo === 'tv'
      ? 'series'
      : input.tmdb_tipo === 'movie'
        ? 'movie'
        : input.serie
          ? 'series'
          : input.titulo
            ? 'movie'
            : undefined
  );
  const spotifyId = firstDefined(input.spotify_id, input.spotifyId);
  const trackTitle = firstDefined(input.track_title, input.trackTitle, input.pista);
  const title = firstDefined(input.title, input.titulo, input.serie);
  const releaseYear = firstDefined(input.release_year, input.releaseYear, input.anio, input.anio_estreno);
  const normalized = {
    media_type: mediaType,
    spotify_id: spotifyId,
    spotify_type: firstDefined(input.spotify_type, input.spotifyTipo, input.spotify_tipo, 'track'),
    track_title: trackTitle,
    album_title: firstDefined(input.album_title, input.albumTitle, input.album) ?? null,
    popularity: firstDefined(input.popularity, input.popularidad) ?? null,
    title,
    localized_title: firstDefined(input.localized_title, input.localizedTitle, input.serie_es) ?? null,
    release_year: releaseYear ?? null,
    directors: normalizeArray(firstDefined(input.directors, input.directors_data, input.director), 'directors'),
    cast: normalizeArray(firstDefined(input.cast, input.cast_members, input.reparto), 'cast'),
    tmdb_id: firstDefined(input.tmdb_id, input.tmdbId) ?? null,
    tmdb_type: firstDefined(input.tmdb_type, input.tmdbType, input.tmdb_tipo) ?? null,
    wikidata_id: firstDefined(input.wikidata_id, input.wikidataId, input.wikidata) ?? null,
    poster_path: firstDefined(input.poster_path, input.posterPath) ?? null
  };
  if (partial) {
    for (const key of Object.keys(normalized)) {
      const sourceKey =
        Object.prototype.hasOwnProperty.call(input, key) ||
        Object.prototype.hasOwnProperty.call(
          input,
          key.replace(/_([a-z])/g, (_, c) => c)
        ) ||
        Object.prototype.hasOwnProperty.call(
          input,
          key === 'track_title'
            ? 'pista'
            : key === 'title'
              ? 'titulo'
              : key === 'release_year'
                ? 'anio'
                : key === 'directors'
                  ? 'director'
                  : key === 'cast'
                    ? 'reparto'
                    : key === 'localized_title'
                      ? 'serie_es'
                      : key === 'album_title'
                        ? 'album'
                        : key === 'popularity'
                          ? 'popularidad'
                          : key
        );
      if (!sourceKey) delete normalized[key];
    }
    return validateEntry(normalized, { partial: true });
  }
  return validateEntry(normalized);
}

function validateEntry(entry, { partial = false } = {}) {
  for (const field of partial
    ? ['media_type', 'spotify_id', 'track_title', 'title'].filter(field => entry[field] !== undefined)
    : REQUIRED) {
    if (entry[field] === undefined || entry[field] === null || String(entry[field]).trim() === '')
      throw validationError(field, 'Es obligatori');
  }
  if (entry.media_type !== undefined && !MEDIA_TYPES.has(entry.media_type)) throw validationError('media_type', 'Ha de ser movie o series');
  if (entry.spotify_id !== undefined && !/^[A-Za-z0-9]{10,}$/.test(String(entry.spotify_id)))
    throw validationError('spotify_id', 'No té un format vàlid');
  if (entry.poster_path !== undefined && entry.poster_path !== null && !/^\/[A-Za-z0-9._-]+$/.test(String(entry.poster_path)))
    throw validationError('poster_path', 'Ha de ser una ruta de TMDB com /abc123.jpg');
  if (entry.spotify_type !== undefined && (typeof entry.spotify_type !== 'string' || !entry.spotify_type.trim()))
    throw validationError('spotify_type', 'Ha de ser un text no buit');
  if (
    entry.popularity !== undefined &&
    entry.popularity !== null &&
    (!Number.isInteger(Number(entry.popularity)) || Number(entry.popularity) < 0 || Number(entry.popularity) > 100)
  )
    throw validationError('popularity', 'Ha de ser un enter entre 0 i 100');
  if (
    entry.release_year !== undefined &&
    entry.release_year !== null &&
    (!Number.isInteger(Number(entry.release_year)) || Number(entry.release_year) < 1800 || Number(entry.release_year) > 2200)
  )
    throw validationError('release_year', 'Ha de ser un any vàlid');
  for (const field of ['directors', 'cast'])
    if (entry[field] !== undefined && !Array.isArray(entry[field])) throw validationError(field, 'Ha de ser un array');
  return entry;
}

function toRow(entry) {
  return {
    ...entry,
    ...(entry.popularity !== undefined && entry.popularity !== null ? { popularity: Number(entry.popularity) } : {}),
    ...(entry.release_year !== undefined && entry.release_year !== null ? { release_year: Number(entry.release_year) } : {})
  };
}

function toPublic(row) {
  if (!row) return null;
  return {
    id: row.id,
    mediaType: row.media_type,
    spotifyId: row.spotify_id,
    spotifyType: row.spotify_type,
    trackTitle: row.track_title,
    albumTitle: row.album_title,
    popularity: row.popularity,
    title: row.title,
    localizedTitle: row.localized_title,
    releaseYear: row.release_year,
    directors: row.directors || [],
    cast: row.cast || [],
    tmdbId: row.tmdb_id,
    tmdbType: row.tmdb_type,
    wikidataId: row.wikidata_id,
    posterPath: row.poster_path ?? null,
    isActive: row.is_active !== false,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function createId() {
  return crypto.randomUUID();
}

module.exports = { normalizeInput, validateEntry, toRow, toPublic, createId, validationError };
