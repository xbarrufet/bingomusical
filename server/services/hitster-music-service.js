const REQUIRED = ['spotify_id', 'track_title', 'artist_name', 'artist_type', 'release_year'];
const ARTIST_TYPES = new Set(['artista', 'grupo', 'desconocido']);

function validationError(field, message) {
  const error = new Error(`${field}: ${message}`);
  error.code = 'validation_error';
  error.field = field;
  return error;
}
function text(value) {
  return value === undefined || value === null ? '' : String(value).trim();
}
function normalizeTrack(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw validationError('track', 'Ha de ser un objecte JSON');
  const track = {
    spotify_id: text(input.spotify_id || input.spotifyId),
    track_title: text(input.track_title || input.trackTitle || input.cancion),
    artist_name: text(input.artist_name || input.artistName || input.nombre),
    artist_type: text(input.artist_type || input.artistType || input.tipo).toLowerCase(),
    release_year: input.release_year ?? input.releaseYear ?? input.anio_publicacion ?? input.anio,
    musicbrainz_id: input.musicbrainz_id || input.musicbrainzId || null,
    source_status: input.source_status || input.estado || null,
    manual_review: input.manual_review ?? input.revision_manual ?? null,
    confidence: input.confidence ?? input.confianza ?? null,
    source: input.source || input.fuente || null
  };
  for (const field of REQUIRED)
    if (track[field] === undefined || track[field] === null || text(track[field]) === '') throw validationError(field, 'És obligatori');
  if (!/^[A-Za-z0-9]{10,}$/.test(track.spotify_id)) throw validationError('spotify_id', 'No té un format vàlid');
  if (!ARTIST_TYPES.has(track.artist_type)) throw validationError('artist_type', 'Ha de ser artista, grupo o desconocido');
  if (!Number.isInteger(Number(track.release_year)) || Number(track.release_year) < 1800 || Number(track.release_year) > 2200)
    throw validationError('release_year', 'Ha de ser un any vàlid');
  track.release_year = Number(track.release_year);
  if (track.manual_review !== null && typeof track.manual_review !== 'boolean') throw validationError('manual_review', 'Ha de ser booleà');
  if (
    track.confidence !== null &&
    (!Number.isFinite(Number(track.confidence)) || Number(track.confidence) < 0 || Number(track.confidence) > 1)
  )
    throw validationError('confidence', 'Ha de ser entre 0 i 1');
  return track;
}
// Importació: array pla de cançons, validat sencer abans d'escriure (sense blocs).
function normalizeDocument(input) {
  if (!Array.isArray(input) || !input.length) throw validationError('document', 'Ha de ser un array de cançons no buit');
  const tracks = input.map(normalizeTrack);
  const ids = new Set();
  tracks.forEach((track, index) => {
    if (ids.has(track.spotify_id)) throw validationError(`[${index}].spotify_id`, 'Duplicat dins del document');
    ids.add(track.spotify_id);
  });
  return { tracks };
}

// Edició parcial: valida només els camps presents. `spotify_id` és immutable.
function normalizePatch(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw validationError('track', 'Ha de ser un objecte JSON');
  if ('spotify_id' in input || 'spotifyId' in input) throw validationError('spotify_id', 'No es pot modificar');
  const pick = (...keys) => keys.find(key => input[key] !== undefined);
  const patch = {};
  const fields = [
    ['track_title', ['track_title', 'trackTitle']],
    ['artist_name', ['artist_name', 'artistName']],
    ['artist_type', ['artist_type', 'artistType']],
    ['release_year', ['release_year', 'releaseYear']]
  ];
  for (const [field, keys] of fields) {
    const key = pick(...keys);
    if (key === undefined) continue;
    const value = text(input[key]);
    if (!value) throw validationError(field, 'És obligatori');
    patch[field] = value;
  }
  if (patch.artist_type !== undefined) {
    patch.artist_type = patch.artist_type.toLowerCase();
    if (!ARTIST_TYPES.has(patch.artist_type)) throw validationError('artist_type', 'Ha de ser artista, grupo o desconocido');
  }
  if (patch.release_year !== undefined) {
    const year = Number(patch.release_year);
    if (!Number.isInteger(year) || year < 1800 || year > 2200) throw validationError('release_year', 'Ha de ser un any vàlid');
    patch.release_year = year;
  }
  const activeKey = pick('is_active', 'isActive');
  if (activeKey !== undefined) {
    if (typeof input[activeKey] !== 'boolean') throw validationError('isActive', 'Ha de ser booleà');
    patch.is_active = input[activeKey];
  }
  if (!Object.keys(patch).length) throw validationError('track', 'No hi ha cap camp a modificar');
  return patch;
}

function normalizeReview(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw validationError('review', 'Ha de ser un objecte');
  const spotifyId = text(input.spotify_id || input.spotifyId);
  const trackTitle = text(input.track_title || input.trackTitle || input.title);
  const artistName = text(input.artist_name || input.artistName || input.groupName || input.grup);
  const isGroup =
    typeof input.isGroup === 'boolean' ? input.isGroup : text(input.artist_type || input.artistType).toLowerCase() === 'grupo';
  const releaseYear = text(input.release_year ?? input.releaseYear ?? input.year ?? input.any);
  if (!spotifyId) throw validationError('spotify_id', 'És obligatori');
  if (!trackTitle) throw validationError('track_title', 'És obligatori');
  if (isGroup && !artistName) throw validationError('groupName', 'És obligatori per a un grup');
  if (!/^\d{4}$/.test(releaseYear)) throw validationError('release_year', 'Ha de tenir exactament quatre dígits');
  return {
    spotify_id: spotifyId,
    track_title: trackTitle,
    artist_name: artistName,
    artist_type: isGroup ? 'grupo' : 'artista',
    release_year: Number(releaseYear)
  };
}
function toPublicTrack(row) {
  if (!row) return null;
  return {
    id: row.id,
    spotifyId: row.spotify_id,
    trackTitle: row.track_title,
    artistName: row.artist_name,
    artistType: row.artist_type,
    releaseYear: row.release_year,
    musicbrainzId: row.musicbrainz_id,
    sourceStatus: row.source_status,
    manualReview: row.manual_review,
    confidence: row.confidence,
    source: row.source,
    isActive: row.is_active !== false,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}
module.exports = { normalizeTrack, normalizePatch, normalizeDocument, normalizeReview, toPublicTrack, validationError };
