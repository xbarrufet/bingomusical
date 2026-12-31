const log = require('../logger');

const API = 'https://musicbrainz.org/ws/2';
const cache = new Map();
let lastRequestAt = 0;
let queue = Promise.resolve();
const MIN_INTERVAL_MS = Math.max(1000, Number(process.env.MUSICBRAINZ_MIN_INTERVAL_MS || 1000));
const MAX_ATTEMPTS = 3;
const VERSION_MARKERS = /\b(remix|live|acoustic|edit|remaster(?:ed)?|radio edit|demo|instrumental|karaoke|re-record(?:ing)?|version)\b/i;

const redactContact = email => (email ? `${String(email).slice(0, 2)}***@${String(email).split('@')[1] || 'redacted'}` : null);
// El detall de cada petició és només per a depuració; reintents i errors surten com a esdeveniments `external.*`.
const trace = (event, fields = {}) => log.debug(`musicbrainz.${event}`, fields);
const SERVICE = 'musicbrainz';
const shellQuote = value => `'${String(value).replace(/'/g, `'\\''`)}'`;
const responseHeader = (response, name) => response.headers?.get?.(name) || null;
const rateLimitInfo = response => {
  const reset = responseHeader(response, 'x-ratelimit-reset');
  const resetSeconds = Number(reset);
  return {
    limit: responseHeader(response, 'x-ratelimit-limit'),
    remaining: responseHeader(response, 'x-ratelimit-remaining'),
    reset,
    resetAt: Number.isFinite(resetSeconds) && resetSeconds > 0 ? new Date(resetSeconds * 1000).toISOString() : null,
    zone: responseHeader(response, 'x-ratelimit-zone')
  };
};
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
  const headers = { Accept: 'application/json', 'User-Agent': 'perosnal songs data capture/1.0 (xbarrufetm@gmail.com)' };
  const curlCommand = `curl --silent --show-error --include ${shellQuote(url)} -H ${shellQuote(`Accept: ${headers.Accept}`)} -H ${shellQuote(`User-Agent: ${headers['User-Agent']}`)}`;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    await waitTurn();
    const started = Date.now();
    trace('request', {
      ...context,
      attempt,
      method: 'GET',
      url,
      curl: curlCommand,
      headers: { Accept: headers.Accept, 'User-Agent': headers['User-Agent'] },
      contact: redactContact(contact)
    });
    try {
      const response = await fetch(url, { headers });
      const durationMs = Date.now() - started;
      const responseBody = await response.text();
      const responseHeaders = typeof response.headers?.entries === 'function' ? Object.fromEntries(response.headers.entries()) : null;
      const rateLimit = rateLimitInfo(response);
      if (response.ok) {
        trace('response', {
          ...context,
          attempt,
          status: response.status,
          statusText: response.statusText || null,
          responseHeaders,
          rateLimit,
          durationMs,
          body: responseBody
        });
        return JSON.parse(responseBody);
      }
      if (![429, 500, 502, 503, 504].includes(response.status)) {
        log.warn('external.error', {
          service: SERVICE,
          ...context,
          attempt,
          status: response.status,
          statusText: response.statusText || null,
          rateLimit,
          durationMs,
          body: responseBody.slice(0, 500),
          result: 'permanent_error'
        });
        return null;
      }
      const retryAfter = Number(response.headers.get('retry-after'));
      const delay = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : Math.min(15000, 1000 * 2 ** (attempt - 1));
      log.warn(response.status === 429 ? 'external.rate_limited' : 'external.error', {
        service: SERVICE,
        ...context,
        attempt,
        status: response.status,
        statusText: response.statusText || null,
        rateLimit,
        durationMs,
        body: responseBody.slice(0, 500),
        retryAfterMs: delay,
        willRetry: attempt < MAX_ATTEMPTS,
        result: 'temporary_error'
      });
      if (attempt === MAX_ATTEMPTS) throw errorResult(response.status, `MusicBrainz HTTP ${response.status}`);
      await new Promise(resolve => setTimeout(resolve, delay));
    } catch (error) {
      if (error.status) throw error;
      log.warn('external.error', {
        service: SERVICE,
        ...context,
        attempt,
        durationMs: Date.now() - started,
        result: 'network_error',
        message: error.message
      });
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
    trace('skip', { ...context, result: 'missing_spotify_id', reason: 'missing_spotify_id' });
    return { status: 'skipped', reason: 'missing_spotify_id' };
  }
  if (!contact) {
    trace('skip', { ...context, result: 'missing_contact', reason: 'missing_contact' });
    return { status: 'skipped', reason: 'missing_contact' };
  }
  const cached = cache.get(spotifyId);
  if (cached && cached.status !== 'temporary_error') {
    trace('cache', { ...context, result: 'cache_hit', status: cached.status });
    return cached;
  }
  trace('cache', { ...context, result: 'cache_miss' });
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
    trace('resolved', {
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
    trace('resolved', {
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
