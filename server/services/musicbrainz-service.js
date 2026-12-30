const crypto = require('crypto');

const API = 'https://musicbrainz.org/ws/2';
const cache = new Map();
let lastRequestAt = 0;
let queue = Promise.resolve();
const MIN_INTERVAL_MS = Math.max(1000, Number(process.env.MUSICBRAINZ_MIN_INTERVAL_MS || 1000));
const MAX_ATTEMPTS = 3;
const VERSION_MARKERS = /\b(remix|live|acoustic|edit|remaster(?:ed)?|radio edit|demo|instrumental|karaoke|re-record(?:ing)?|version)\b/i;

const redactContact = email => (email ? `${String(email).slice(0, 2)}***@${String(email).split('@')[1] || 'redacted'}` : null);
const log = (event, fields = {}) => console.info('[musicbrainz]', JSON.stringify({ event, ...fields }));
const normalize = value =>
  String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
const yearOf = value => {
  const match = String(value || '').match(/\b(\d{4})\b/);
  return match ? Number(match[1]) : null;
};
const errorResult = (status, message) => Object.assign(new Error(message), { status });

function artistText(credit) {
  return (credit || [])
    .map(item => item.name || item.artist?.name || '')
    .join(' ')
    .trim();
}
function artistType(credit) {
  const type = (credit || []).map(item => item.artist?.type || item.type).find(Boolean);
  return type === 'Group' ? 'grupo' : type ? 'artista' : 'desconocido';
}
function candidateScore(song, recording) {
  const title = normalize(recording.title);
  const artist = normalize(artistText(recording['artist-credit']));
  const wantedTitle = normalize(song.title);
  const wantedArtist = normalize(song.artist);
  const ratio = (a, b) => {
    if (!a || !b) return 0;
    const max = Math.max(a.length, b.length);
    let same = 0;
    for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] === b[i]) same++;
    return same / max;
  };
  const titleScore = title === wantedTitle ? 1 : ratio(title, wantedTitle);
  const artistScore = artist === wantedArtist ? 1 : ratio(artist, wantedArtist);
  const version = VERSION_MARKERS.test(`${recording.title || ''} ${recording.disambiguation || ''}`);
  return { score: titleScore * 0.6 + artistScore * 0.4, titleScore, artistScore, version, year: yearOf(recording['first-release-date']) };
}

async function waitTurn() {
  const previous = queue;
  let release;
  queue = new Promise(resolve => {
    release = resolve;
  });
  await previous;
  const wait = MIN_INTERVAL_MS - (Date.now() - lastRequestAt);
  if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait));
  lastRequestAt = Date.now();
  release();
}

async function request(path, params, contact, context) {
  const url = `${API}${path}?${new URLSearchParams({ ...params, fmt: 'json' })}`;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    await waitTurn();
    const started = Date.now();
    log('request', { ...context, attempt, url: `${API}${path}`, contact: redactContact(contact) });
    try {
      const response = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': `BingoMusical/1.0 (${contact})` } });
      const durationMs = Date.now() - started;
      if (response.ok) {
        log('response', { ...context, attempt, status: response.status, durationMs });
        return await response.json();
      }
      if (![429, 500, 502, 503, 504].includes(response.status)) {
        log('response', { ...context, attempt, status: response.status, durationMs, result: 'permanent_error' });
        return null;
      }
      const retryAfter = Number(response.headers.get('retry-after'));
      const delay = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : Math.min(15000, 1000 * 2 ** (attempt - 1));
      log('retry', { ...context, attempt, status: response.status, durationMs, delayMs: delay, result: 'temporary_error' });
      if (attempt === MAX_ATTEMPTS) throw errorResult(response.status, `MusicBrainz HTTP ${response.status}`);
      await new Promise(resolve => setTimeout(resolve, delay));
    } catch (error) {
      if (error.status) throw error;
      log('error', { ...context, attempt, durationMs: Date.now() - started, result: 'network_error', message: error.message });
      if (attempt === MAX_ATTEMPTS) throw error;
      await new Promise(resolve => setTimeout(resolve, Math.min(15000, 1000 * 2 ** (attempt - 1))));
    }
  }
  return null;
}

function choose(song, recordings) {
  const ranked = (recordings || [])
    .map(recording => ({ recording, ...candidateScore(song, recording) }))
    .sort((a, b) => b.score - a.score || (a.year || 9999) - (b.year || 9999));
  const best = ranked[0];
  if (!best || best.score < 0.72 || best.titleScore < 0.65 || best.artistScore < 0.5 || best.version || !best.year) return null;
  return {
    status: 'matched',
    musicbrainzId: best.recording.id || null,
    artistId: best.recording['artist-credit']?.[0]?.artist?.id || null,
    trackTitle: best.recording.title || song.title,
    artistName: artistText(best.recording['artist-credit']) || song.artist,
    artistType: artistType(best.recording['artist-credit']),
    releaseYear: best.year,
    confidence: Number(best.score.toFixed(3)),
    sourceStatus: 'matched',
    alternateVersion: false
  };
}

async function resolve(song, { contact, gameId = null, roundId = null } = {}) {
  const spotifyId = String(song.spotifyId || '').trim();
  const context = { gameId, roundId, spotifyId };
  if (!spotifyId) {
    log('skip', { ...context, result: 'missing_spotify_id', reason: 'missing_spotify_id' });
    return { status: 'skipped', reason: 'missing_spotify_id' };
  }
  if (!contact) {
    log('skip', { ...context, result: 'missing_contact', reason: 'missing_contact' });
    return { status: 'skipped', reason: 'missing_contact' };
  }
  const cached = cache.get(spotifyId);
  if (cached && cached.status !== 'temporary_error') {
    log('cache', { ...context, result: 'cache_hit', status: cached.status });
    return cached;
  }
  log('cache', { ...context, result: 'cache_miss' });
  const started = Date.now();
  try {
    let data;
    if (song.isrc) data = await request('/recording', { query: `isrc:${song.isrc}`, limit: 10 }, contact, context);
    let recordings = data?.recordings || [];
    if (!recordings.length) {
      data = await request(
        '/recording',
        {
          query: `recording:"${String(song.title || '').replace(/"/g, ' ')}" AND artist:"${String(song.artist || '').replace(/"/g, ' ')}"`,
          limit: 10
        },
        contact,
        context
      );
      recordings = data?.recordings || [];
    }
    const result = choose(song, recordings) || {
      status: 'skipped',
      reason: recordings.length ? 'low_confidence_or_alternate_version' : 'not_found'
    };
    if (result.status === 'matched' && result.artistType === 'desconegut' && result.artistId) {
      const artist = await request(`/artist/${encodeURIComponent(result.artistId)}`, {}, contact, context);
      if (artist?.type === 'Group') result.artistType = 'grupo';
      else if (artist?.type) result.artistType = 'artista';
    }
    const stored = { ...result, spotifyId, checkedAt: new Date().toISOString() };
    cache.set(spotifyId, stored);
    log('resolved', {
      ...context,
      result: stored.status || stored.sourceStatus,
      confidence: stored.confidence || null,
      releaseYear: stored.releaseYear || null,
      musicbrainzId: stored.musicbrainzId || null,
      durationMs: Date.now() - started,
      reason: stored.reason || null
    });
    return stored;
  } catch (error) {
    const result = {
      status: 'temporary_error',
      reason: error.status === 429 || error.status === 503 ? 'quota' : 'network',
      checkedAt: new Date().toISOString()
    };
    cache.set(spotifyId, result);
    log('resolved', {
      ...context,
      result: result.status,
      reason: result.reason,
      status: error.status || null,
      durationMs: Date.now() - started
    });
    return result;
  }
}

function clearCache() {
  cache.clear();
  lastRequestAt = 0;
}
module.exports = { resolve, clearCache, normalize, redactContact };
