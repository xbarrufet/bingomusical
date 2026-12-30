require('./helpers/only-mode')('simple');
const assert = require('assert');
const musicbrainz = require('../server/services/musicbrainz-service');

async function main() {
  const originalFetch = global.fetch;
  const calls = [];
  global.fetch = async url => {
    calls.push(String(url));
    return {
      ok: true,
      status: 200,
      headers: { get: () => null },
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
    const second = await musicbrainz.resolve(song, { contact: 'admin@example.com' });
    assert.strictEqual(second.status, 'matched');
    assert.strictEqual(calls.length, 1, 'La segona resolució ha de sortir de la cache');
    const missing = await musicbrainz.resolve({ spotifyId: 'spotify-2', title: 'Song', artist: 'Artist' }, { contact: null });
    assert.strictEqual(missing.reason, 'missing_contact');
    musicbrainz.clearCache();
    let quotaAttempt = 0;
    global.fetch = async () => {
      quotaAttempt++;
      if (quotaAttempt === 1) return { ok: false, status: 503, headers: { get: key => (key === 'retry-after' ? '0.001' : null) } };
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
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
    global.fetch = originalFetch;
    console.log('MusicBrainz service test OK · matching, any més antic, cache i contacte');
  } catch (error) {
    global.fetch = originalFetch;
    throw error;
  }
}
main().catch(error => {
  console.error(`MusicBrainz service test ERROR: ${error.stack}`);
  process.exitCode = 1;
});
