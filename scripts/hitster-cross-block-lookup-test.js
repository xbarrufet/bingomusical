require('./helpers/only-mode')('local');
process.env.BINGO_MODE = 'local';
process.env.BINGO_SQLITE_PATH = ':memory:';
const assert = require('assert');
const catalog = require('../server/db/hitster-music');

async function main() {
  await catalog.importDocument({
    name: 'Temazos',
    tracks: [
      {
        spotify_id: '12345678901',
        track_title: 'Same Song',
        artist_name: 'Same Artist',
        artist_type: 'grupo',
        release_year: 1984,
        musicbrainz_id: 'mb-same'
      }
    ]
  });

  assert.strictEqual(await catalog.findTrackBySpotifyId('12345678901', { confirmedOnly: true }), null);
  const found = await catalog.findTrackBySpotifyId('12345678901', { allBlocks: true, excludeBlockName: 'Custom' });
  assert.strictEqual(found.trackTitle, 'Same Song');
  assert.strictEqual(found.releaseYear, 1984);
  assert.strictEqual(found.musicbrainzId, 'mb-same');
  console.log('Hitster cross-block lookup OK');
}

main().catch(error => {
  console.error(`Hitster cross-block lookup ERROR: ${error.stack}`);
  process.exitCode = 1;
});
