process.env.NODE_ENV = 'test';
process.env.SPOTIFY_TEST_ACCESS_TOKEN = 'test-token';
const assert = require('assert');
const { spotifyTrackId, getSpotifyTrackDetails, getSpotifyTrack } = require('../server/spotify/client');

const ID = '4eHbdreAnSOrDDsFfc4Fpm';
for (const input of [
  ID,
  `spotify:track:${ID}`,
  `https://open.spotify.com/track/${ID}?si=abc`,
  `https://open.spotify.com/intl-es/track/${ID}`,
  `  ${ID} `
])
  assert.strictEqual(spotifyTrackId(input), ID, input);
for (const input of ['', null, 'abc', 'spotify:playlist:' + ID, 'https://open.spotify.com/playlist/' + ID, 'no es un id!'])
  assert.strictEqual(spotifyTrackId(input), null, String(input));

const realFetch = global.fetch;
global.fetch = async url => {
  assert.ok(String(url).endsWith(`/v1/tracks/${ID}`), url);
  return new Response(
    JSON.stringify({
      id: ID,
      uri: `spotify:track:${ID}`,
      name: 'I Will Always Love You',
      popularity: 77,
      artists: [{ name: 'Whitney Houston' }],
      album: { name: 'The Bodyguard - Original Soundtrack Album', release_date: '1992-11-17', images: [{ url: 'http://img' }] }
    }),
    { status: 200 }
  );
};
(async () => {
  try {
    const details = await getSpotifyTrackDetails(`https://open.spotify.com/track/${ID}`, 'org');
    assert.strictEqual(details.title, 'I Will Always Love You');
    assert.strictEqual(details.albumTitle, 'The Bodyguard - Original Soundtrack Album');
    assert.strictEqual(details.popularity, 77);
    // El contracte que fan servir Karaoke i Hitster no canvia
    const basic = await getSpotifyTrack(ID, 'org');
    assert.ok(!('albumTitle' in basic) && !('popularity' in basic));
    global.fetch = async () => new Response('{}', { status: 404 });
    assert.strictEqual(await getSpotifyTrackDetails(ID, 'org'), null);
    assert.strictEqual(await getSpotifyTrackDetails('x', 'org'), null);
    console.log('Spotify track lookup test OK · parser d’ID/URI/URL i detalls amb àlbum i popularitat');
  } finally {
    global.fetch = realFetch;
  }
})().catch(error => {
  console.error(error);
  process.exit(1);
});
