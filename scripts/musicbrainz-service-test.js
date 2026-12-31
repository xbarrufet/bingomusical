require('./helpers/only-mode')('local');
const assert = require('assert');
const musicbrainz = require('../server/services/musicbrainz-service');
const { captureLogs } = require('./helpers/log-capture');

async function main() {
  const originalFetch = global.fetch;
  const calls = [];
  const requestOptions = [];
  const capture = captureLogs();
  const logs = capture.lines;
  global.fetch = async (url, options) => {
    calls.push(String(url));
    requestOptions.push(options);
    return {
      ok: true,
      status: 200,
      headers: { get: () => null },
      text: async () =>
        JSON.stringify({
          recordings: [
            {
              id: 'mbid-1',
              title: 'Song',
              'artist-credit': [{ name: 'Artist', artist: { type: 'Group' } }],
              'first-release-date': '1984-01-01'
            },
            {
              id: 'mbid-2',
              title: 'Song',
              'artist-credit': [{ name: 'Artist', artist: { type: 'Group' } }],
              'first-release-date': '1999-01-01'
            }
          ]
        }),
      json: async () => ({
        recordings: [
          {
            id: 'mbid-1',
            title: 'Song',
            'artist-credit': [{ name: 'Artist', artist: { type: 'Group' } }],
            'first-release-date': '1984-01-01'
          },
          {
            id: 'mbid-2',
            title: 'Song',
            'artist-credit': [{ name: 'Artist', artist: { type: 'Group' } }],
            'first-release-date': '1999-01-01'
          }
        ]
      })
    };
  };
  try {
    musicbrainz.clearCache();
    const song = { spotifyId: 'spotify-1', isrc: 'ISRC-1', title: 'Song', artist: 'Artist' };
    const first = await musicbrainz.resolve(song, { contact: 'admin@example.com', gameId: 'GAME', roundId: 'ROUND' });
    assert.strictEqual(first.status, 'matched');
    assert.strictEqual(first.releaseYear, 1984);
    assert.strictEqual(first.artistType, 'grupo');
    assert.strictEqual(calls.length, 1);
    assert.strictEqual(requestOptions[0].headers['User-Agent'], 'perosnal songs data capture/1.0 (xbarrufetm@gmail.com)');
    assert.ok(logs.some(log => log.includes('"event":"musicbrainz.request"') && log.includes('curl') && log.includes('isrc%3AISRC-1')));
    assert.ok(logs.some(log => log.includes('"event":"musicbrainz.response"') && log.includes('"body":"{\\"recordings\\"')));
    assert.ok(!logs.join('\n').includes('@gmail.com') && !logs.join('\n').includes('admin@example.com'), 'cap correu als logs');
    const second = await musicbrainz.resolve(song, { contact: 'admin@example.com' });
    assert.strictEqual(second.status, 'matched');
    assert.strictEqual(calls.length, 1, 'La segona resolució ha de sortir de la cache');
    const missing = await musicbrainz.resolve({ spotifyId: 'spotify-2', title: 'Song', artist: 'Artist' }, { contact: null });
    assert.strictEqual(missing.reason, 'missing_contact');
    musicbrainz.clearCache();
    let quotaAttempt = 0;
    global.fetch = async () => {
      quotaAttempt++;
      if (quotaAttempt === 1)
        return {
          ok: false,
          status: 503,
          headers: {
            get: key =>
              ({
                'retry-after': '0.001',
                'x-ratelimit-limit': '800',
                'x-ratelimit-remaining': '0',
                'x-ratelimit-reset': '1493872380',
                'x-ratelimit-zone': 'global'
              })[key] || null
          },
          text: async () => 'MusicBrainz unavailable: overloaded'
        };
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        text: async () =>
          JSON.stringify({
            recordings: [
              {
                id: 'mbid-3',
                title: 'Song',
                'artist-credit': [{ name: 'Artist', artist: { type: 'Group' } }],
                'first-release-date': '1984'
              }
            ]
          }),
        json: async () => ({
          recordings: [
            { id: 'mbid-3', title: 'Song', 'artist-credit': [{ name: 'Artist', artist: { type: 'Group' } }], 'first-release-date': '1984' }
          ]
        })
      };
    };
    const retried = await musicbrainz.resolve({ ...song, spotifyId: 'spotify-3' }, { contact: 'admin@example.com' });
    assert.strictEqual(retried.status, 'matched');
    assert.strictEqual(quotaAttempt, 2, 'Un 503 ha de fer reintent amb backoff');
    assert.ok(
      logs.some(
        log =>
          log.includes('"event":"external.error"') &&
          log.includes('MusicBrainz unavailable: overloaded') &&
          log.includes('"zone":"global"') &&
          log.includes('"remaining":"0"')
      )
    );
    global.fetch = originalFetch;
    capture.restore();
    console.log('MusicBrainz service test OK · matching, any més antic, cache i contacte');
  } catch (error) {
    global.fetch = originalFetch;
    capture.restore();
    throw error;
  }
}
main().catch(error => {
  console.error(`MusicBrainz service test ERROR: ${error.stack}`);
  process.exitCode = 1;
});
