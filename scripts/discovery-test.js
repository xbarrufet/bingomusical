// Prova en procés del joc Descobriment: sense sala ni cartrons, opcions de playlist i llista pública.
process.env.NODE_ENV = 'test';
process.env.BINGO_TEST_AUTH_BYPASS = '1';
process.env.BINGO_MAX_PLAYLIST_SONGS = '42';
for (const key of ['SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY'])
  process.env[key] = '';

const http = require('http');
const { startRound } = require('../server/rounds');
const assert = require('assert');
const { handleHttpRequest } = require('../server/http');
const { normalizePlaylistDisplay } = require('../server/games-catalog');

const server = http.createServer(handleHttpRequest);
async function call(base, path, body, method = 'POST') {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined
  });
  const raw = await response.text();
  return { status: response.status, data: raw ? JSON.parse(raw) : {} };
}

async function main() {
  assert.deepStrictEqual(normalizePlaylistDisplay(undefined, 'discovery').value, { show: true, onlyDiscovered: false });
  assert.deepStrictEqual(normalizePlaylistDisplay(undefined, 'bingo').value, { show: false, onlyDiscovered: false });
  assert.deepStrictEqual(normalizePlaylistDisplay({ show: false, onlyDiscovered: true }, 'discovery').value, {
    show: false,
    onlyDiscovered: false
  });
  assert.strictEqual(normalizePlaylistDisplay({ show: 'si' }, 'discovery').error.field, 'playlistDisplay.show');
  const { getGame, configForGame } = require('../server/games-catalog');
  const { limitDiscoveryPlaylist } = require('../server/services/discovery-service');
  assert.strictEqual(getGame('discovery').defaults().songLimit, 42);
  assert.deepStrictEqual(configForGame({ gameType: 'discovery', config: {} }).songLimitEnabled, false);
  const shortPlaylist = { songCount: 2, songs: [{ number: 1 }, { number: 2 }] };
  assert.strictEqual(limitDiscoveryPlaylist(shortPlaylist, { songLimitEnabled: true, songLimit: 5 }).songs.length, 2);

  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const catalog = (await call(base, '/api/games/catalog', null, 'GET')).data;
    const entry = catalog.games.find(item => item.id === 'discovery');
    assert.ok(entry && entry.available && entry.usesPlayers === false && entry.playlistDisplay.show === true);
    assert.strictEqual(entry.defaults.songLimit, 42);
    const playlist = (await call(base, '/api/playlists', null, 'GET')).data.find(item => item.songCount >= 25);

    const invalidLimit = await call(base, '/api/games', {
      gameType: 'discovery',
      playlistId: playlist.id,
      config: { songLimitEnabled: true, songLimit: 'nope' }
    });
    assert.strictEqual(invalidLimit.status, 400);
    assert.strictEqual(invalidLimit.data.field, 'songLimit');
    assert.match(invalidLimit.data.error, /enter positiu/);

    const limited = await call(base, '/api/games', {
      gameType: 'discovery',
      playlistId: playlist.id,
      config: { songLimitEnabled: true, songLimit: 2 }
    });
    assert.strictEqual(limited.status, 201);
    assert.strictEqual(limited.data.config.songLimit, 2);
    assert.strictEqual(limited.data.playlist.songCount, Math.min(playlist.songCount, 2));
    const { games } = require('../server/state');
    assert.strictEqual(new Set(games.get(limited.data.id).playlist.songs.map(song => song.number)).size, 2);

    const unlimited = await call(base, '/api/games', {
      gameType: 'discovery',
      playlistId: playlist.id,
      config: { songLimitEnabled: false, songLimit: 'invalid' }
    });
    assert.strictEqual(unlimited.status, 201);
    assert.strictEqual(unlimited.data.config.songLimitEnabled, false);
    assert.strictEqual(unlimited.data.playlist.songCount, playlist.songCount);

    const created = await call(base, '/api/games', {
      gameType: 'discovery',
      playlistId: playlist.id,
      players: ['Ana'],
      cardFields: ['title'],
      config: { rows: 9 }
    });
    assert.strictEqual(created.status, 201);
    assert.strictEqual(created.data.status, 'playing');
    assert.deepStrictEqual(
      { enabled: created.data.config.songLimitEnabled, limit: created.data.config.songLimit },
      { enabled: true, limit: 42 }
    );
    assert.deepStrictEqual(created.data.players, []);
    assert.deepStrictEqual(created.data.playlistDisplay, { show: true, onlyDiscovered: false });
    const id = created.data.id;
    const limitedGame = games.get(limited.data.id);
    startRound(limitedGame, { song: { title: 'first', artist: 'artist one' } });
    startRound(limitedGame, { song: { title: 'second', artist: 'artist two' } });
    const exhausted = await call(base, `/api/games/${limited.data.id}/draw`, {});
    assert.strictEqual(exhausted.status, 400);
    assert.match(exhausted.data.error, /límit de cançons/);

    assert.strictEqual(
      (await call(base, '/api/games', { gameType: 'discovery', playlistId: playlist.id, playlistDisplay: { show: 'x' } })).status,
      400
    );
    for (const action of ['join', 'heartbeat', 'mark']) {
      const response = await call(base, `/api/games/${id}/${action}`, { name: 'Ana' });
      assert.strictEqual(response.status, 400, action);
      assert.strictEqual(response.data.error, 'Aquesta partida no admet jugadors');
    }
    assert.strictEqual((await call(base, `/api/games/${id}/start`, {})).status, 400);

    const full = (await call(base, `/api/games/${id}/songs`, null, 'GET')).data;
    assert.strictEqual(full.songs.length, Math.min(playlist.songCount, 42));
    assert.deepStrictEqual(Object.keys(full.songs[0]).sort(), ['artist', 'number', 'title']);
    assert.ok(full.songs.every((song, index, all) => !index || all[index - 1].number < song.number));

    // Només descobertes: cal simular les extraccions, ja que draw necessita Spotify.
    const only = (
      await call(base, '/api/games', {
        gameType: 'discovery',
        playlistId: playlist.id,
        playlistDisplay: { show: true, onlyDiscovered: true }
      })
    ).data;
    assert.strictEqual((await call(base, `/api/games/${only.id}/songs`, null, 'GET')).data.songs.length, 0);
    const stored = games.get(only.id);
    startRound(stored, { playlistNumber: 7, song: { title: 'a', artist: 'b' }, status: 'revealed' });
    startRound(stored, { playlistNumber: 3, song: { title: 'c', artist: 'd' }, status: 'revealed' });
    startRound(stored, { playlistNumber: 9, song: { title: 'e', artist: 'f' } });
    const partial = (await call(base, `/api/games/${only.id}/songs`, null, 'GET')).data.songs.map(song => song.number);
    assert.deepStrictEqual(partial, [3, 7]);

    const hidden = (
      await call(base, '/api/games', {
        gameType: 'discovery',
        playlistId: playlist.id,
        playlistDisplay: { show: false, onlyDiscovered: true }
      })
    ).data;
    assert.deepStrictEqual(hidden.playlistDisplay, { show: false, onlyDiscovered: false });
    assert.strictEqual((await call(base, `/api/games/${hidden.id}/songs`, null, 'GET')).status, 404);
    const bingo = (await call(base, '/api/games', { playlistId: playlist.id })).data;
    assert.strictEqual((await call(base, `/api/games/${bingo.id}/songs`, null, 'GET')).status, 404);
    assert.strictEqual(bingo.status, 'lobby');

    // Bingo amb la llista activada per l'organitzador: l'endpoint serveix la llista (swipe del cartró).
    const bingoList = (await call(base, '/api/games', { playlistId: playlist.id, playlistDisplay: { show: true, onlyDiscovered: true } }))
      .data;
    assert.deepStrictEqual(bingoList.playlistDisplay, { show: true, onlyDiscovered: true });
    assert.strictEqual((await call(base, `/api/games/${bingoList.id}/songs`, null, 'GET')).data.songs.length, 0);
    const bingoAll = (await call(base, '/api/games', { playlistId: playlist.id, playlistDisplay: { show: true } })).data;
    const bingoSongs = (await call(base, `/api/games/${bingoAll.id}/songs`, null, 'GET')).data;
    assert.strictEqual(bingoSongs.songs.length, Math.min(playlist.songCount, 42));
    assert.deepStrictEqual(Object.keys(bingoSongs.songs[0]).sort(), ['artist', 'number', 'title']);
    const storedBingo = games.get(bingoList.id);
    startRound(storedBingo, { playlistNumber: 5, song: { title: 'a', artist: 'b' }, status: 'revealed' });
    startRound(storedBingo, { playlistNumber: 2, song: { title: 'c', artist: 'd' } });
    assert.deepStrictEqual(
      (await call(base, `/api/games/${bingoList.id}/songs`, null, 'GET')).data.songs.map(song => song.number),
      [5]
    );

    const closed = await call(base, `/api/games/${id}/close`);
    assert.strictEqual(closed.data.status, 'finished');
    assert.strictEqual((await call(base, `/api/games/${id}/songs`, null, 'GET')).data.status, 'finished');
    console.log(`Discovery test OK · partida ${id}`);
  } finally {
    server.close();
  }
}
main().catch(error => {
  console.error(error);
  process.exit(1);
});
