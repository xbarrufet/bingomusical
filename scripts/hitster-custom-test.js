process.env.BINGO_MODE = 'simple';
process.env.NODE_ENV = 'test';
process.env.SPOTIFY_TEST_ACCESS_TOKEN = 'test-token';
const assert = require('assert');
const http = require('http');
const { handleHttpRequest } = require('../server');

const port = 3138;
const base = `http://127.0.0.1:${port}`;
const track = (id, title, isrc) => ({ id, uri: `spotify:track:${id}`, name: title, external_ids: { isrc }, artists: [{ name: 'Group' }], album: { release_date: '2020-01-01', images: [] }, duration_ms: 180000 });
const response = (status, data = null, headers = {}) => ({ ok: status >= 200 && status < 300, status, headers: { get: key => headers[key.toLowerCase()] || null }, json: async () => data, text: async () => data ? JSON.stringify(data) : '' });

async function main() {
  const originalFetch = global.fetch;
  const server = http.createServer(handleHttpRequest);
  const first = track('bad-track', 'Bad Song', 'ISRC-BAD');
  const second = track('good-track', 'Good Song', 'ISRC-GOOD');
  global.fetch = async (input, options = {}) => {
    const url = String(input);
    if (url.startsWith(base)) return originalFetch(input, options);
    if (url.includes('api.spotify.com')) {
      if (url.includes('/v1/playlists/testplaylist/items')) return response(200, { items: [{ track: first }, { track: second }], next: null });
      if (url.includes('/v1/playlists/testplaylist')) return response(200, { name: 'Custom test', description: 'Test', external_urls: { spotify: 'https://open.spotify.com/playlist/testplaylist' } });
      if (url.includes('/v1/tracks/bad-track')) return response(200, first);
      if (url.includes('/v1/tracks/good-track')) return response(200, second);
      if (url.includes('/v1/me/player/devices')) return response(200, { devices: [{ id: 'device-1', is_active: true, is_restricted: false }] });
      if (url.includes('/v1/me/player/play') || url.includes('/v1/me/player/pause')) return response(204);
      if (url.includes('/v1/me/player')) return response(200, { item: second, progress_ms: 0, is_playing: true });
    }
    if (url.includes('musicbrainz.org')) {
      const query = decodeURIComponent(new URL(url).searchParams.get('query') || '');
      if (query.includes('Good Song')) return response(200, { recordings: [{ id: 'mb-good', title: 'Good Song', 'artist-credit': [{ name: 'Group', artist: { type: 'Group' } }], 'first-release-date': '1984-01-01' }] });
      return response(200, { recordings: [] });
    }
    return originalFetch(input, options);
  };
  Math.random = () => 0.999;
  await new Promise(resolve => server.listen(port, '127.0.0.1', resolve));
  const call = async (path, body = null, method = body ? 'POST' : 'GET') => {
    const result = await originalFetch(`${base}${path}`, body ? { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
    const data = await result.json().catch(() => ({}));
    if (!result.ok) throw new Error(`${method} ${path}: ${result.status} ${JSON.stringify(data)}`);
    return data;
  };
  try {
    const game = await call('/api/games', { gameType: 'hitster-custom', config: { difficulty: 'basic', songSeconds: 1 }, playlistId: 'spotify-testplaylist', playlistName: 'Custom test', spotifyUrl: 'https://open.spotify.com/playlist/testplaylist', songCount: 2, players: [] });
    assert.strictEqual(game.gameType, 'hitster-custom');
    const joined = await call(`/api/games/${game.id}/join`, { name: 'Ana' });
    await call(`/api/games/${game.id}/start`, {});
    const round = await call(`/api/games/${game.id}/hitster/round`, {});
    assert.strictEqual(round.hitster.round.status, 'answering');
    assert.strictEqual(round.hitster.round.soundtrack.trackTitle, 'Good Song');
    assert.strictEqual(round.hitster.round.soundtrack.releaseYear, 1984);
    await new Promise(resolve => setTimeout(resolve, 1100));
    const revealed = await call(`/api/games/${game.id}?view=screen`);
    assert.strictEqual(revealed.hitster.round.status, 'revealed');
    assert.strictEqual(revealed.hitster.round.solution.releaseYear, 1984);
    assert.ok(joined.player.id);
    console.log('Hitster Custom HTTP test OK · salt, prepare, any, playback i revelació');
  } finally {
    global.fetch = originalFetch;
    server.close();
  }
}
main().catch(error => { console.error(`Hitster Custom HTTP test ERROR: ${error.stack}`); process.exitCode = 1; });
