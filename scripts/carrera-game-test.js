process.env.NODE_ENV = 'test';
process.env.BINGO_TEST_AUTH_BYPASS = '1';
process.env.SPOTIFY_TEST_ACCESS_TOKEN = 'carrera-test-token';
for (const key of ['SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY'])
  process.env[key] = '';

const test = require('node:test');
const assert = require('node:assert/strict');
const realFetch = global.fetch;
const service = require('../server/services/game-service');
const { games, importedPlaylists } = require('../server/state');
const spotifyCommands = [];

global.fetch = async input => {
  const url = new URL(String(input));
  if (url.hostname !== 'api.spotify.com') return realFetch(input);
  if (url.pathname === '/v1/me/player/devices')
    return new Response(JSON.stringify({ devices: [{ id: 'test-device', name: 'Test device', is_active: true }] }), { status: 200 });
  if (url.pathname.startsWith('/v1/playlists/unloaded'))
    return new Response(
      JSON.stringify({
        ...(url.pathname.endsWith('/items')
          ? {
              items: [
                { item: { id: 'loadedtrack123', uri: 'spotify:track:loadedtrack123', name: 'Loaded Track', artists: [{ name: 'Artist' }] } }
              ],
              next: null
            }
          : { name: 'Unloaded playlist', description: '' })
      }),
      { status: 200 }
    );
  if (url.pathname.startsWith('/v1/me/player/')) {
    spotifyCommands.push(url.pathname.split('/').at(-1));
    return new Response(null, { status: 204 });
  }
  throw new Error(`Spotify request inesperada: ${url.pathname}`);
};

test('Carrera keeps the queue, awards points, and advances manually', async () => {
  importedPlaylists.set('carrera-test', {
    id: 'carrera-test',
    file: null,
    name: 'Carrera test',
    description: '',
    spotifyUrl: '',
    songCount: 2,
    songs: [
      { number: 1, title: 'Track One', artist: 'Artist', uri: 'spotify:track:trackone12345', image: 'https://example.test/one.jpg' },
      { number: 2, title: 'Track Two', artist: 'Artist', uri: 'spotify:track:tracktwo12345', image: 'https://example.test/two.jpg' }
    ]
  });
  const originalRandom = Math.random;
  Math.random = () => 0;
  try {
    const organizer = { id: null, testBypass: true };
    const created = await service.createGame({ gameType: 'carrera', playlistId: 'carrera-test' }, organizer);
    const game = games.get(created.id);
    assert.equal(created.gameType, 'carrera');
    assert.equal(created.status, 'lobby');
    assert.equal(created.playlist.id, 'carrera-test');
    const ana = await service.joinGame(game, { name: 'Ana' });
    const bia = await service.joinGame(game, { name: 'Bia' });
    assert.equal(ana.card, null);
    const started = await service.startGame(game, {}, organizer);
    assert.equal(started.carrera.status, 'playing');
    assert.equal(started.carrera.song.title, 'Track One');
    assert.equal((await service.getGameView(game, 'screen')).round.song, null, 'Smart TV no revela la cançó mentre sona');
    assert.equal(
      (await service.getGameView(game, 'player', { playerId: ana.player.id })).round.song,
      undefined,
      'Player no revela la cançó mentre sona'
    );

    const first = await service.buzzCarrera(game, { playerId: ana.player.id, joinToken: ana.joinToken });
    assert.equal(first.carrera.status, 'answering');
    assert.equal(first.carrera.song, undefined, 'La vista del jugador no revela la cançó');
    const second = await service.buzzCarrera(game, { playerId: bia.player.id, joinToken: bia.joinToken });
    assert.deepEqual(
      second.carrera.queue.map(item => item.playerId),
      [ana.player.id, bia.player.id]
    );

    const commandsBeforeWrong = spotifyCommands.length;
    const wrong = await service.resolveCarreraAnswer(game, { correct: false }, organizer);
    assert.equal(wrong.carrera.currentPlayerId, bia.player.id);
    assert.equal(wrong.carrera.status, 'answering');
    assert.equal(spotifyCommands.length, commandsBeforeWrong, 'la cançó continua pausada mentre queden respostes a la cua');
    await assert.rejects(
      () => service.buzzCarrera(game, { playerId: ana.player.id, joinToken: ana.joinToken }),
      error => error.status === 409
    );
    const correct = await service.resolveCarreraAnswer(game, { correct: true }, organizer);
    assert.ok(spotifyCommands.includes('play'), 'la resposta correcta reprèn Spotify');
    assert.equal(correct.carrera.status, 'won');
    assert.equal(correct.carrera.scores[bia.player.id], 7);
    assert.equal(
      (await service.getGameView(game, 'screen')).round.song.title,
      'Track One',
      'Smart TV revela la cançó després d’una resposta correcta'
    );
    assert.equal(
      (await service.getGameView(game, 'player', { playerId: ana.player.id })).round.song.title,
      'Track One',
      'Player revela la cançó després d’una resposta correcta'
    );
    const next = await service.nextCarreraSong(game, organizer);
    assert.equal(next.carrera.status, 'playing');
    assert.equal(next.carrera.round, 2);
    assert.equal(next.carrera.song.title, 'Track Two');
  } finally {
    Math.random = originalRandom;
    importedPlaylists.delete('carrera-test');
    for (const [id, game] of games) if (game.gameType === 'carrera') games.delete(id);
    global.fetch = realFetch;
  }
});

test('Carrera loads a Spotify playlist before drawing its first song', async () => {
  global.fetch = async input => {
    const url = new URL(String(input));
    if (url.hostname !== 'api.spotify.com') return realFetch(input);
    if (url.pathname === '/v1/me/player/devices')
      return new Response(JSON.stringify({ devices: [{ id: 'test-device', name: 'Test device', is_active: true }] }), { status: 200 });
    if (url.pathname.startsWith('/v1/playlists/unloaded'))
      return new Response(
        JSON.stringify({
          ...(url.pathname.endsWith('/items')
            ? {
                items: [
                  {
                    item: { id: 'loadedtrack123', uri: 'spotify:track:loadedtrack123', name: 'Loaded Track', artists: [{ name: 'Artist' }] }
                  }
                ],
                next: null
              }
            : { name: 'Unloaded playlist', description: '' })
        }),
        { status: 200 }
      );
    if (url.pathname.startsWith('/v1/me/player/')) return new Response(null, { status: 204 });
    throw new Error(`Spotify request inesperada: ${url.pathname}`);
  };
  importedPlaylists.set('spotify-unloaded', {
    id: 'spotify-unloaded',
    file: null,
    name: 'Unloaded playlist',
    description: '',
    spotifyUrl: 'https://open.spotify.com/playlist/unloaded',
    songCount: 1,
    songs: []
  });
  try {
    const organizer = { id: null, testBypass: true };
    const created = await service.createGame({ gameType: 'carrera', playlistId: 'spotify-unloaded' }, organizer);
    const game = games.get(created.id);
    await service.joinGame(game, { name: 'Ana' });
    const started = await service.startGame(game, {}, organizer);
    assert.equal(started.carrera.status, 'playing');
    assert.equal(started.carrera.song.title, 'Loaded Track');
    assert.equal(game.maxSongs, 1);
  } finally {
    importedPlaylists.delete('spotify-unloaded');
    for (const [id, game] of games) if (game.gameType === 'carrera') games.delete(id);
    global.fetch = realFetch;
  }
});
