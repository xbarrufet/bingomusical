require('./helpers/only-mode')('local');
// Esdeveniments de partida als logs: creació, jugadors, cartrons, cançons, pausa/represa, canvis i tancament (Spotify simulat).
process.env.NODE_ENV = 'test';
process.env.BINGO_TEST_AUTH_BYPASS = '1';
for (const key of ['SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY'])
  process.env[key] = '';

const assert = require('assert');
const http = require('http');
const { captureLogs } = require('./helpers/log-capture');

// Spotify simulat: es substitueix abans de carregar els serveis, que n'agafen les funcions en carregar-se.
const spotify = require('../server/spotify/client');
const spotifyState = { failPlay: false, failPause: false };
spotify.playSpotifySong = async () => {
  if (spotifyState.failPlay) throw new Error('Obre Spotify en un dispositiu actiu');
  return { deviceFallback: false, uri: 'spotify:track:abc', image: null, durationMs: 1000 };
};
spotify.pauseSpotify = async () => {
  if (spotifyState.failPause) throw new Error('Spotify no respon');
  return {};
};
spotify.resumeSpotify = async () => ({});
spotify.listSpotifyDevices = async () => [{ id: 'dev-1', name: 'Mòbil', isRestricted: false }];

const { handleHttpRequest } = require('../server/http');
const server = http.createServer(handleHttpRequest);

async function call(base, path, body, method = 'POST') {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: method === 'GET' ? undefined : JSON.stringify(body || {})
  });
  const raw = await response.text();
  return { status: response.status, data: raw ? JSON.parse(raw) : {} };
}

async function main() {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const capture = captureLogs();
  const events = name => capture.events(name);
  try {
    const playlist = (await call(base, '/api/playlists', null, 'GET')).data.find(item => item.songCount >= 25);
    const created = (
      await call(base, '/api/games', { playlistId: playlist.id, cardFields: ['number', 'title', 'artist'], players: ['Preconfigurada'] })
    ).data;
    const id = created.id;

    // Creació
    const [gameCreated] = events('game.created');
    assert.strictEqual(gameCreated.gameId, id);
    assert.strictEqual(gameCreated.gameType, 'bingo');
    assert.strictEqual(gameCreated.level, 'info');
    assert.ok(gameCreated.songCount >= 25);
    assert.strictEqual(gameCreated.presetPlayers, 1);
    assert.ok(!('email' in gameCreated));

    // Canvi de playlist abans de començar
    assert.strictEqual((await call(base, `/api/games/${id}/playlist`, { playlistId: playlist.id })).status, 200);
    assert.strictEqual(events('game.playlist_changed')[0].gameId, id);

    // Jugadors: nou, nom duplicat, token invàlid
    const ana = (await call(base, `/api/games/${id}/join`, { name: 'Ana' })).data;
    const [joined] = events('player.joined');
    assert.strictEqual(joined.playerName, 'Ana');
    assert.strictEqual(joined.playerId, ana.player.id);
    assert.strictEqual(joined.gameId, id);
    assert.strictEqual((await call(base, `/api/games/${id}/join`, { name: 'Ana' })).status, 401);
    assert.strictEqual(events('player.join_rejected').at(-1).reason, 'name_taken');
    assert.strictEqual(events('player.join_rejected').at(-1).level, 'warn');
    assert.strictEqual((await call(base, `/api/games/${id}/join`, { playerId: ana.player.id, joinToken: 'token-dolent-123' })).status, 401);
    assert.strictEqual(events('player.join_rejected').at(-1).reason, 'invalid_token');
    assert.strictEqual((await call(base, `/api/games/${id}/join`, { playerId: 'no-existeix' })).status, 400);
    assert.strictEqual(events('player.join_rejected').at(-1).reason, 'unknown_player');

    // Inici i cartrons
    assert.strictEqual((await call(base, `/api/games/${id}/start`, {})).status, 200);
    const started = events('game.started')[0];
    assert.strictEqual(started.players, 1);
    assert.strictEqual(started.source, 'organizer');
    const startCards = events('card.generated');
    assert.strictEqual(startCards.length, 1);
    assert.strictEqual(startCards[0].origin, 'start');
    assert.strictEqual(startCards[0].playerId, ana.player.id);

    // Entrada tardana i reconnexió; el heartbeat no genera esdeveniments de jugador
    const berta = (await call(base, `/api/games/${id}/join`, { name: 'Berta' })).data;
    assert.strictEqual(events('player.joined').at(-1).playerName, 'Berta');
    assert.strictEqual(events('card.generated').at(-1).origin, 'late_join');
    const before = events('player.joined').length + events('player.reconnected').length;
    await call(base, `/api/games/${id}/heartbeat`, { playerId: berta.player.id, joinToken: berta.joinToken });
    assert.strictEqual(events('player.joined').length + events('player.reconnected').length, before);
    assert.strictEqual((await call(base, `/api/games/${id}/join`, { playerId: ana.player.id, joinToken: ana.joinToken })).status, 200);
    assert.strictEqual(events('player.reconnected')[0].playerId, ana.player.id);

    // Cançons
    assert.strictEqual((await call(base, `/api/games/${id}/draw`, {})).status, 200);
    const [drawn] = events('song.drawn');
    assert.strictEqual(drawn.number, 1);
    assert.ok(drawn.title && drawn.playlistNumber !== undefined);
    assert.strictEqual((await call(base, `/api/games/${id}/reveal`, {})).status, 200);
    const [revealed] = events('song.revealed');
    assert.strictEqual(revealed.number, 1);
    assert.strictEqual(revealed.title, drawn.title);

    // Pausa, represa, dispositiu
    await call(base, `/api/games/${id}/pause`, {});
    await call(base, `/api/games/${id}/resume`, {});
    await call(base, `/api/games/${id}/device`, { deviceId: 'dev-1' });
    assert.strictEqual(events('game.paused')[0].source, 'organizer');
    assert.strictEqual(events('game.resumed')[0].gameId, id);
    assert.strictEqual(events('game.device_changed')[0].deviceId, 'dev-1');

    // Reproducció fallida: l'error es veu i es mantè la resposta
    spotifyState.failPlay = true;
    assert.strictEqual((await call(base, `/api/games/${id}/draw`, {})).status, 400);
    spotifyState.failPlay = false;
    const failedPlay = events('song.play_failed')[0];
    assert.strictEqual(failedPlay.level, 'warn');
    assert.strictEqual(failedPlay.gameId, id);
    assert.ok(failedPlay.reason.includes('Spotify'));

    // Tancament amb la pausa de Spotify fallida: es tanca igualment i queda un warn
    spotifyState.failPause = true;
    assert.strictEqual((await call(base, `/api/games/${id}/close`, {})).status, 200);
    spotifyState.failPause = false;
    const pauseFailed = events('game.spotify_pause_failed')[0];
    assert.strictEqual(pauseFailed.level, 'warn');
    assert.strictEqual(pauseFailed.gameId, id);
    const closed = events('game.closed')[0];
    assert.strictEqual(closed.songsDrawn, 1);

    // Altres tipus de partida
    capture.clear();
    const karaoke = await call(base, '/api/games', { gameType: 'karaoke' });
    assert.strictEqual(karaoke.status, 400, 'el tipus karaoke ja no existeix');
    assert.strictEqual(events('game.created').length, 0, 'un tipus desconegut no registra game.created');
    const discovery = await call(base, '/api/games', { gameType: 'discovery', playlistId: playlist.id });
    assert.strictEqual(discovery.status, 201);
    assert.strictEqual(events('game.created').at(-1).gameType, 'discovery');

    // Cap secret als logs
    capture.clear();
    const g2 = (await call(base, '/api/games', { playlistId: playlist.id })).data;
    const player = (await call(base, `/api/games/${g2.id}/join`, { name: 'Clara' })).data;
    await call(base, `/api/games/${g2.id}/join`, { playerId: player.player.id, joinToken: player.joinToken });
    const dump = capture.text();
    assert.ok(!dump.includes(player.joinToken), 'el joinToken no ha d’aparèixer als logs');
    console.log('Game events logging test OK · partida, jugadors, cartrons, cançons, pausa, dispositiu i tancament');
  } finally {
    capture.restore();
    server.close();
    server.closeAllConnections?.();
  }
}

main().then(
  () => process.exit(0),
  error => {
    console.error(`Game events logging test ERROR: ${error.stack}`);
    process.exit(1);
  }
);
