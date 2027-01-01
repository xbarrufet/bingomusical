// Client mínim de TMDB per a l'alta guiada del catàleg BSO. La clau (`TMDB_API_KEY`) només viu al servidor.
const log = require('../logger');

const API = 'https://api.themoviedb.org/3';
const IMAGES = 'https://image.tmdb.org/t/p/w185';
const POSTER_BASE = 'https://image.tmdb.org/t/p/w342';

// URL del pòster a partir de la ruta parcial de TMDB (`poster_path`); null si no n'hi ha.
const posterUrl = posterPath => (posterPath ? `${POSTER_BASE}${posterPath}` : null);
const CAST_LIMIT = 5;

function tmdbError(message, status, code) {
  return Object.assign(new Error(message), { status, code });
}

// Consulta per defecte: l'àlbum sense els sufixos habituals de banda sonora; si queda buit, el títol de la cançó.
function cleanAlbumQuery(album, trackTitle = '') {
  const cleaned = String(album || '')
    .replace(/[([][^)\]]*(soundtrack|score|music from|ost|deluxe|edition|remaster)[^)\]]*[)\]]/gi, ' ')
    .replace(
      /\s*[-–:]\s*(the\s+)?(original\s+)?(motion\s+picture\s+|tv\s+|television\s+|film\s+|movie\s+)?(soundtrack|score|cast\s+recording|ost|o\.s\.t\.|bso)\b.*$/i,
      ''
    )
    .replace(/\s*[-–:]\s*music\s+(from|inspired by)\b.*$/i, '')
    .replace(/\b(original\s+)?(motion\s+picture\s+|tv\s+|television\s+)?(soundtrack|score|o\.s\.t\.|ost|bso)\b/gi, ' ')
    .replace(
      /^\s*music\s+(from|inspired by)\s+(and\s+inspired\s+by\s+)?(the\s+)?(motion\s+picture\s+|film\s+|tv\s+series\s+|television\s+series\s+)?/i,
      ''
    )
    .replace(/\s*[-–:]\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || String(trackTitle || '').trim();
}

async function tmdbRequest(path, params = {}) {
  const key = process.env.TMDB_API_KEY;
  if (!key) throw tmdbError('Falta configurar TMDB_API_KEY al servidor', 503, 'tmdb_not_configured');
  const url = new URL(`${API}${path}`);
  Object.entries(params).forEach(([name, value]) => url.searchParams.set(name, value));
  const bearer = key.startsWith('eyJ');
  if (!bearer) url.searchParams.set('api_key', key);
  // Només es registra la ruta: la URL pot dur la clau (`api_key`) a la query.
  const started = Date.now();
  let response;
  try {
    response = await fetch(url, { headers: bearer ? { Authorization: `Bearer ${key}` } : {} });
  } catch (error) {
    log.warn('external.error', { service: 'tmdb', path, reason: 'network_error', message: error.message });
    throw tmdbError(`No s’ha pogut connectar amb TMDB: ${error.message}`, 502, 'tmdb_unavailable');
  }
  if (response.status === 401) {
    log.warn('external.error', { service: 'tmdb', path, status: 401, reason: 'key_rejected' });
    throw tmdbError('TMDB ha rebutjat la clau (TMDB_API_KEY)', 503, 'tmdb_not_configured');
  }
  if (response.status === 429) {
    log.warn('external.rate_limited', {
      service: 'tmdb',
      path,
      status: 429,
      retryAfterMs: Number(response.headers?.get?.('retry-after')) * 1000 || undefined
    });
    throw tmdbError('TMDB ha retornat l’error 429', 502, 'tmdb_unavailable');
  }
  if (!response.ok) {
    log.warn('external.error', { service: 'tmdb', path, status: response.status });
    throw tmdbError(`TMDB ha retornat l’error ${response.status}`, response.status === 404 ? 404 : 502, 'tmdb_unavailable');
  }
  log.debug('external.request', { service: 'tmdb', path, status: response.status, durationMs: Date.now() - started });
  return response.json();
}

const yearOf = value => {
  const year = Number(String(value || '').slice(0, 4));
  return Number.isInteger(year) && year > 0 ? year : null;
};

async function searchTmdb(query) {
  const text = String(query || '').trim();
  if (!text) return [];
  const data = await tmdbRequest('/search/multi', { query: text, language: 'en-US', include_adult: 'false' });
  return (data.results || [])
    .filter(item => item.media_type === 'movie' || item.media_type === 'tv')
    .slice(0, 10)
    .map(item => ({
      tmdbId: item.id,
      type: item.media_type === 'tv' ? 'series' : 'movie',
      tmdbType: item.media_type,
      title: item.title || item.name || '',
      year: yearOf(item.release_date || item.first_air_date),
      overview: item.overview || '',
      posterUrl: item.poster_path ? `${IMAGES}${item.poster_path}` : null
    }));
}

// Esborrany normalitzat (format d'importació del catàleg) per a una pel·lícula o sèrie de TMDB.
async function tmdbDraft(tmdbType, id) {
  if (tmdbType !== 'movie' && tmdbType !== 'tv') throw tmdbError('tipus: Ha de ser movie o tv', 400, 'validation_error');
  const tmdbId = Number(id);
  if (!Number.isInteger(tmdbId) || tmdbId <= 0) throw tmdbError('id: Ha de ser un identificador de TMDB', 400, 'validation_error');
  const [english, spanish] = await Promise.all([
    tmdbRequest(`/${tmdbType}/${tmdbId}`, { language: 'en-US', append_to_response: 'credits' }),
    tmdbRequest(`/${tmdbType}/${tmdbId}`, { language: 'es-ES' })
  ]);
  const isTv = tmdbType === 'tv';
  const title = (isTv ? english.name : english.title) || '';
  const localized = (isTv ? spanish.name : spanish.title) || '';
  const directors = isTv
    ? (english.created_by || []).map(person => person.name)
    : (english.credits?.crew || []).filter(person => person.job === 'Director').map(person => person.name);
  return {
    media_type: isTv ? 'series' : 'movie',
    tmdb_id: tmdbId,
    tmdb_type: tmdbType,
    title,
    localized_title: localized && localized !== title ? localized : null,
    poster_path: english.poster_path || null,
    release_year: yearOf(isTv ? english.first_air_date : english.release_date),
    directors: [...new Set(directors.filter(Boolean))],
    cast: (english.credits?.cast || []).slice(0, CAST_LIMIT).map(person => ({ actor: person.name, personaje: person.character || '' }))
  };
}

module.exports = { cleanAlbumQuery, searchTmdb, tmdbDraft, posterUrl };
