require('./helpers/only-mode')('local');
process.env.BINGO_MODE = 'local';
process.env.NODE_ENV = 'test';
process.env.SPOTIFY_TEST_ACCESS_TOKEN = 'test-token';
const assert = require('assert');
const http = require('http');
const { handleHttpRequest } = require('../server');

const port = 3138;
const base = `http://127.0.0.1:${port}`;
const track = (id, title, isrc) => ({
  id,
  uri: `spotify:track:${id}`,
  name: title,
  external_ids: { isrc },
  artists: [{ name: 'Group' }],
  album: { release_date: '2020-01-01', images: [] },
  duration_ms: 180000
});
const response = (status, data = null, headers = {}) => ({
  ok: status >= 200 && status < 300,
  status,
  headers: { get: key => headers[key.toLowerCase()] || null },
  json: async () => data,
  text: async () => (data ? JSON.stringify(data) : '')
});

async function main() {
  const originalFetch = global.fetch;
  const server = http.createServer(handleHttpRequest);
  const first = track('bad-track', 'Bad Song', 'ISRC-BAD');
  const second = track('good-track', 'Good Song', 'ISRC-GOOD');
  let delayGoodLookup = false;
  let pauseCalls = 0;
  global.fetch = async (input, options = {}) => {
    const url = String(input);
    if (url.startsWith(base)) return originalFetch(input, options);
    if (url.includes('api.spotify.com')) {
      if (url.includes('/v1/playlists/testplaylist/items'))
        return response(200, { items: [{ track: first }, { track: second }], next: null });
      if (url.includes('/v1/playlists/testplaylist'))
        return response(200, {
          name: 'Custom test',
          description: 'Test',
          external_urls: { spotify: 'https://open.spotify.com/playlist/testplaylist' }
        });
      if (url.includes('/v1/tracks/bad-track')) return response(200, first);
      if (url.includes('/v1/tracks/good-track')) return response(200, second);
      if (url.includes('/v1/me/player/devices'))
        return response(200, { devices: [{ id: 'device-1', is_active: true, is_restricted: false }] });
      if (url.includes('/v1/me/player/pause')) {
        pauseCalls++;
        return response(204);
      }
      if (url.includes('/v1/me/player/play')) return response(204);
      if (url.includes('/v1/me/player')) return response(200, { item: second, progress_ms: 0, is_playing: true });
    }
    if (url.includes('musicbrainz.org')) {
      const query = decodeURIComponent(new URL(url).searchParams.get('query') || '');
      if (query.includes('Good Song')) {
        if (delayGoodLookup) await new Promise(resolve => setTimeout(resolve, 120));
        return response(200, {
          recordings: [
            {
              id: 'mb-good',
              title: 'Good Song',
              'artist-credit': [{ name: 'Group', artist: { type: 'Group' } }],
              'first-release-date': '1984-01-01'
            }
          ]
        });
      }
      return response(200, { recordings: [] });
    }
    return originalFetch(input, options);
  };
  Math.random = () => 0.999;
  await new Promise(resolve => server.listen(port, '127.0.0.1', resolve));
  const call = async (path, body = null, method = body ? 'POST' : 'GET', headers = {}) => {
    const result = await originalFetch(
      `${base}${path}`,
      body ? { method, headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) } : { method, headers }
    );
    const data = await result.json().catch(() => ({}));
    if (!result.ok) throw new Error(`${method} ${path}: ${result.status} ${JSON.stringify(data)}`);
    return data;
  };
  try {
    const game = await call('/api/games', {
      gameType: 'hitster-custom',
      config: { difficulty: 'basic', songSeconds: 1 },
      playlistId: 'spotify-testplaylist',
      playlistName: 'Custom test',
      spotifyUrl: 'https://open.spotify.com/playlist/testplaylist',
      songCount: 2,
      players: []
    });
    assert.strictEqual(game.gameType, 'hitster-custom');
    const joined = await call(`/api/games/${game.id}/join`, { name: 'Ana' });
    const joinedB = await call(`/api/games/${game.id}/join`, { name: 'Berta' });
    await call(`/api/games/${game.id}/start`, {});
    delayGoodLookup = true;
    const preparingRequest = call(`/api/games/${game.id}/hitster/round`, {});
    await new Promise(resolve => setTimeout(resolve, 20));
    const preparing = await call(`/api/games/${game.id}?view=screen`);
    assert.strictEqual(preparing.hitster.prepare.status, 'preparing');
    const round = await preparingRequest;
    assert.strictEqual(round.hitster.round.status, 'answering');
    assert.strictEqual(round.hitster.round.soundtrack.trackTitle, 'Good Song');
    assert.strictEqual(round.hitster.round.soundtrack.releaseYear, 1984);
    assert.strictEqual(round.hitster.round.prepare.status, 'ready');
    const firstAnswer = await call(`/api/games/${game.id}/hitster/answer`, {
      playerId: joined.player.id,
      joinToken: joined.joinToken,
      value: '1984'
    });
    assert.strictEqual(firstAnswer.game.hitster.round.status, 'answering');
    const secondAnswer = await call(`/api/games/${game.id}/hitster/answer`, {
      playerId: joinedB.player.id,
      joinToken: joinedB.joinToken,
      value: '1984'
    });
    assert.strictEqual(
      secondAnswer.game.hitster.round.status,
      'answering',
      'Tots han respost: la ronda continua oberta fins que es revela'
    );
    assert.strictEqual(pauseCalls, 0);
    await call(`/api/games/${game.id}/hitster/reveal`, {});
    const revealed = await call(`/api/games/${game.id}?view=screen`);
    assert.strictEqual(revealed.hitster.round.status, 'revealed');
    assert.strictEqual(revealed.hitster.round.solution.releaseYear, 1984);
    assert.strictEqual(pauseCalls, 0, 'Revelar no pausa la música');
    const adminView = await call(`/api/games/${game.id}`);
    assert.strictEqual(adminView.hitster.round.review.artistName, 'Group');
    const edited = await call(`/api/games/${game.id}/hitster/data/edit`, {
      spotifyId: 'good-track',
      trackTitle: 'Good Song',
      artistType: 'grupo',
      artistName: 'The Group',
      releaseYear: '1985'
    });
    assert.strictEqual(edited.hitster.round.review.artistName, 'The Group');
    const confirmed = await call(`/api/games/${game.id}/hitster/data/confirm`, {});
    assert.strictEqual(confirmed.hitster.round.review.confirmed, true);
    const customTracks = await call('/api/hitster/music/tracks');
    const stored = customTracks.find(track => track.spotifyId === 'good-track');
    assert.strictEqual(stored.releaseYear, 1985);
    assert.strictEqual(stored.manualReview, true);
    assert.strictEqual(stored.sourceStatus, 'confirmed');
    const tvSession = await call('/api/tv/sessions', {}, 'POST');
    await call(`/api/games/${game.id}/tv/pair`, { code: tvSession.code });
    const tvView = await call(`/api/games/${game.id}?view=screen`, null, 'GET', {
      'X-TV-Session': tvSession.sessionId,
      'X-TV-Secret': tvSession.secret
    });
    assert.strictEqual(tvView.hitster.round.review.confirmed, true);
    await assert.rejects(() =>
      call(`/api/games/${game.id}/hitster/answer`, { playerId: joined.player.id, joinToken: joined.joinToken, value: '1984' })
    );
    await assert.rejects(() => call(`/api/games/${game.id}/hitster/round`, {}));
    const failed = await call(`/api/games/${game.id}?view=screen`);
    assert.strictEqual(failed.hitster.round.prepare.status, 'failed');
    assert.ok(joined.player.id);
    console.log('Hitster Custom HTTP test OK · salt, prepare, feedback, any, playback i revelació');
  } finally {
    global.fetch = originalFetch;
    server.close();
  }
}
main().catch(error => {
  console.error(`Hitster Custom HTTP test ERROR: ${error.stack}`);
  process.exitCode = 1;
});
