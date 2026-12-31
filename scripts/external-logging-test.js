require('./helpers/only-mode')('local');
// Logs de les integracions externes: Spotify, LRCLIB i TMDB (errors, 429 i detall només a debug). Sense xarxa real.
process.env.NODE_ENV = 'test';
// Valors de prova generats a cada execució (cap secret literal al repositori).
const randomText = () => require('crypto').randomBytes(12).toString('base64url');
const SPOTIFY_TOKEN = randomText();
const TMDB_KEY = `k${randomText()}`;
process.env.SPOTIFY_TEST_ACCESS_TOKEN = SPOTIFY_TOKEN;
process.env.TMDB_API_KEY = TMDB_KEY;
const assert = require('assert');
const { captureLogs } = require('./helpers/log-capture');
const spotify = require('../server/spotify/client');
const { createLrclibClient } = require('../server/lyrics/lrclib-client');
const { searchTmdb } = require('../server/services/tmdb-service');

const realFetch = global.fetch;
const reply = (status, data = {}, headers = {}) => ({
  ok: status < 400,
  status,
  headers: { get: name => headers[name.toLowerCase()] ?? null },
  json: async () => data,
  text: async () => JSON.stringify(data)
});

async function main() {
  const capture = captureLogs();
  const events = name => capture.events(name);
  try {
    // Spotify: correcte només a debug; 429 amb Retry-After; error genèric
    let script = () => reply(204);
    global.fetch = async (url, options) => script(String(url), options);
    await spotify.getSpotifyTrack('ABCDEFGHIJK', 'org-1');
    const ok = events('external.request').find(item => item.service === 'spotify');
    assert.strictEqual(ok.level, 'debug');
    assert.strictEqual(ok.path, '/v1/tracks/ABCDEFGHIJK');
    assert.strictEqual(events('external.error').length + events('external.rate_limited').length, 0, 'una crida correcta no genera avisos');

    script = () => reply(429, { error: { message: 'API rate limit exceeded' } }, { 'retry-after': '7' });
    await assert.rejects(() => spotify.getSpotifyTrack('ABCDEFGHIJK', 'org-1'));
    const limited = events('external.rate_limited')[0];
    assert.strictEqual(limited.level, 'warn');
    assert.strictEqual(limited.service, 'spotify');
    assert.strictEqual(limited.status, 429);
    assert.strictEqual(limited.retryAfterMs, 7000);

    script = () => reply(503, { error: { message: 'Service unavailable' } });
    await assert.rejects(() => spotify.getSpotifyTrack('ABCDEFGHIJK', 'org-1'));
    const failed = events('external.error').find(item => item.service === 'spotify');
    assert.strictEqual(failed.status, 503);
    assert.strictEqual(failed.path, '/v1/tracks/ABCDEFGHIJK');

    // Nivell info: el detall de les crides correctes no surt
    capture.clear();
    process.env.LOG_LEVEL = 'info';
    script = () => reply(204);
    await spotify.getSpotifyTrack('ABCDEFGHIJK', 'org-1');
    assert.strictEqual(capture.lines.length, 0);
    process.env.LOG_LEVEL = 'debug';

    // LRCLIB: 429 amb reintents i error de xarxa
    let mode = 'limited';
    const client = createLrclibClient({
      fetchImpl: async () => {
        if (mode === 'down') throw new Error('xarxa caiguda');
        return mode === 'limited' ? reply(429, {}, { 'retry-after': '0' }) : reply(200, { id: 1 });
      },
      sleep: async () => {},
      random: () => 0,
      minIntervalMs: 1,
      defaultRetryMs: 1,
      env: { LRCLIB_BASE_URL: 'http://lrclib.test' }
    });
    capture.clear();
    await assert.rejects(() => client.request('/api/get', { track_name: 'x' }), /LRCLIB limita/);
    const lrclib = events('external.rate_limited').filter(item => item.service === 'lrclib');
    assert.ok(lrclib.length >= 1);
    assert.strictEqual(lrclib[0].level, 'warn');
    assert.strictEqual(lrclib[0].path, '/api/get');
    assert.strictEqual(lrclib.at(-1).willRetry, false);
    mode = 'down';
    await new Promise(resolve => setTimeout(resolve, 5));
    await assert.rejects(() => client.request('/api/get', { track_name: 'y' }), /xarxa/);
    assert.strictEqual(events('external.error').find(item => item.service === 'lrclib').message, 'xarxa caiguda');

    // TMDB: error HTTP, 429 i xarxa; la clau no es veu mai
    capture.clear();
    global.fetch = async () => reply(500);
    await assert.rejects(() => searchTmdb('film'), /TMDB/);
    assert.strictEqual(events('external.error').find(item => item.service === 'tmdb').status, 500);
    global.fetch = async () => reply(429, {}, { 'retry-after': '3' });
    await assert.rejects(() => searchTmdb('film'), /429/);
    assert.strictEqual(events('external.rate_limited').find(item => item.service === 'tmdb').retryAfterMs, 3000);
    global.fetch = async () => {
      throw new Error(`fetch failed https://api.themoviedb.org/3/search/multi?api_key=${TMDB_KEY}`);
    };
    await assert.rejects(() => searchTmdb('film'), /TMDB/);
    global.fetch = async () => reply(200, { results: [] });
    await searchTmdb('film');
    assert.strictEqual(events('external.request').find(item => item.service === 'tmdb').level, 'debug');

    // Cap secret als logs de cap integració
    const dump = capture.text();
    assert.ok(!dump.includes(TMDB_KEY), 'la clau de TMDB no ha d’aparèixer');
    assert.ok(!capture.lines.join('\n').includes(SPOTIFY_TOKEN), 'el token de Spotify no ha d’aparèixer');
    console.log('External logging test OK · Spotify, LRCLIB i TMDB: errors, 429, detall només a debug i sense secrets');
  } finally {
    global.fetch = realFetch;
    capture.restore();
  }
}

main().then(
  () => process.exit(0),
  error => {
    console.error(`External logging test ERROR: ${error.stack}`);
    process.exit(1);
  }
);
