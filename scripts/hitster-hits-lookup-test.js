// Catàleg pla de Hits: cerca per spotify_id i confirmació de dades de referència (mode local, en memòria).
require('./helpers/only-mode')('local');
process.env.BINGO_MODE = 'local';
process.env.BINGO_SQLITE_PATH = ':memory:';
const assert = require('assert');
const catalog = require('../server/db/hitster-music');

const track = {
  spotify_id: '12345678901',
  track_title: 'Same Song',
  artist_name: 'Same Artist',
  artist_type: 'grupo',
  release_year: 1984,
  musicbrainz_id: 'mb-same'
};

async function main() {
  await catalog.importTracks([track]);

  // Dada de referència: es troba, però no compta com a confirmada
  assert.strictEqual(await catalog.findTrackBySpotifyId('12345678901', { confirmedOnly: true }), null);
  const found = await catalog.findTrackBySpotifyId('12345678901');
  assert.strictEqual(found.trackTitle, 'Same Song');
  assert.strictEqual(found.releaseYear, 1984);
  assert.strictEqual(found.musicbrainzId, 'mb-same');

  // Importació atòmica: un duplicat rebutja tot el lot
  await assert.rejects(
    () => catalog.importTracks([{ ...track, spotify_id: 'ZZZZZZZZZZZ' }, track]),
    error => catalog.isDuplicate(error)
  );
  assert.strictEqual((await catalog.listTracks({ active: 'all' })).length, 1);

  // Confirmar una cançó de referència actualitza la mateixa fila
  const confirmed = await catalog.upsertCustomTrack({ ...track, release_year: 1985 });
  assert.strictEqual(confirmed.id, found.id);
  assert.strictEqual((await catalog.listTracks({ active: 'all' })).length, 1);
  const again = await catalog.findTrackBySpotifyId('12345678901', { confirmedOnly: true });
  assert.strictEqual(again.releaseYear, 1985);
  assert.strictEqual(again.musicbrainzId, 'mb-same');

  // Desactivar-la la treu de la cerca
  await catalog.toggleTrack(found.id, false);
  assert.strictEqual(await catalog.findTrackBySpotifyId('12345678901'), null);
  console.log('Hitster hits lookup OK');
}

main().catch(error => {
  console.error(`Hitster hits lookup ERROR: ${error.stack}`);
  process.exitCode = 1;
});
