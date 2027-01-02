// Prova en procés del tancament de partida: close, 409 en accions i vista finished.
process.env.NODE_ENV = 'test';
process.env.BINGO_TEST_AUTH_BYPASS = '1';
for (const key of ['SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY'])
  process.env[key] = '';

const http = require('http');
const assert = require('assert');
const { handleHttpRequest } = require('../server/http');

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
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const playlist = (await call(base, '/api/playlists', null, 'GET')).data.find(item => item.songCount >= 25);
    const id = (await call(base, '/api/games', { playlistId: playlist.id })).data.id;
    assert.strictEqual((await call(base, '/api/games', null, 'GET')).status, 200);
    const { games } = require('../server/state');
    const playingId = (await call(base, '/api/games', { playlistId: playlist.id })).data.id;
    Object.assign(games.get(playingId), {
      status: 'playing',
      rounds: [{ playlistNumber: 1 }],
      players: [
        {
          id: 'p1',
          name: 'Ada',
          card: {
            cells: [
              { number: 1, marked: false },
              { number: 2, marked: false }
            ]
          }
        },
        { id: 'p2', name: 'Biel', card: { cells: [{ number: 1, marked: false }] } }
      ]
    });
    const missingWinner = await call(base, `/api/games/${playingId}/close`, {});
    assert.strictEqual(missingWinner.status, 400, 'Bingo exige seleccionar el guanyador');
    const unknownWinner = await call(base, `/api/games/${playingId}/close`, { winnerPlayerId: 'outsider' });
    assert.strictEqual(unknownWinner.status, 400, 'Bingo rebutja guanyadors que no són participants');
    assert.strictEqual(games.get(playingId).status, 'playing', 'una selecció invàlida no tanca la partida');
    const closedPlaying = await call(base, `/api/games/${playingId}/close`, { winnerPlayerId: 'p1' });
    assert.strictEqual(closedPlaying.status, 200, 'tancar una partida en joc sense Spotify no ha de fallar');
    assert.strictEqual(closedPlaying.data.status, 'finished');
    assert.deepStrictEqual(
      closedPlaying.data.finalResults.players.map(player => [player.name, player.score]),
      [
        ['Ada', 1],
        ['Biel', 1]
      ]
    );
    assert.deepStrictEqual(
      closedPlaying.data.finalResults.winners,
      ['p1'],
      'el guanyador seleccionat té prioritat sobre l’empat de puntuació'
    );
    assert.deepStrictEqual(closedPlaying.data.rounds, [], 'les rondes es netegen després de guardar el resum final');
    const finishedScreen = await call(base, `/api/games/${playingId}?view=screen`, null, 'GET');
    assert.deepStrictEqual(finishedScreen.data.finalResults, closedPlaying.data.finalResults);
    const finishedPlayer = await call(base, `/api/games/${playingId}?view=player&playerId=p1`, null, 'GET');
    assert.strictEqual(finishedPlayer.data.finalResults, undefined, 'la vista de jugador no exposa la classificació');
    assert.strictEqual(finishedPlayer.data.playerOutcome, 'winner', 'la vista player rep el resultat autoritatiu junt amb la finalització');
    const finishedNonWinner = await call(base, `/api/games/${playingId}?view=player&playerId=p2`, null, 'GET');
    assert.strictEqual(finishedNonWinner.data.playerOutcome, 'participant');
    const finishedUnknownPlayer = await call(base, `/api/games/${playingId}?view=player&playerId=outsider`, null, 'GET');
    assert.strictEqual(finishedUnknownPlayer.data.playerOutcome, undefined, 'un ID que no pertany a la partida no rep resultat individual');
    const closedAgain = await call(base, `/api/games/${playingId}/close`);
    assert.deepStrictEqual(closedAgain.data.finalResults, closedPlaying.data.finalResults, 'tancar de nou conserva el resum existent');
    games.get(id).players = [{ id: 'p0', name: 'Jugador' }];
    const closed = await call(base, `/api/games/${id}/close`, { winnerPlayerId: 'p0' });
    assert.strictEqual(closed.status, 200);
    assert.strictEqual(closed.data.status, 'finished');
    assert.strictEqual((await call(base, `/api/games/${id}?view=player`, null, 'GET')).data.status, 'finished');
    const { finalResultsFor } = require('../server/services/game-service');
    const discovery = finalResultsFor({
      gameType: 'discovery',
      players: [
        { id: 'p1', name: 'Ada' },
        { id: 'p2', name: 'Biel' }
      ]
    });
    assert.deepStrictEqual(discovery.players, [
      { playerId: 'p1', name: 'Ada' },
      { playerId: 'p2', name: 'Biel' }
    ]);
    const hitster = finalResultsFor({
      gameType: 'hitster-hits',
      players: [
        { id: 'p1', name: 'Ada' },
        { id: 'p2', name: 'Biel' }
      ],
      rounds: [
        {
          extra: {
            hitster: {
              answers: [
                { playerId: 'p1', correct: true },
                { playerId: 'p2', validatedCorrect: true },
                { playerId: 'p1', correct: false }
              ]
            }
          }
        }
      ]
    });
    assert.deepStrictEqual(
      hitster.players.map(player => [player.name, player.score]),
      [
        ['Ada', 1],
        ['Biel', 1]
      ]
    );
    const hitsterWinner = finalResultsFor(
      {
        gameType: 'hitster-hits',
        players: [
          { id: 'p1', name: 'Ada' },
          { id: 'p2', name: 'Biel' }
        ],
        rounds: [
          {
            extra: {
              hitster: {
                answers: [
                  { playerId: 'p1', correct: true },
                  { playerId: 'p1', validatedCorrect: true },
                  { playerId: 'p2', correct: true }
                ]
              }
            }
          }
        ]
      },
      null,
      'p2'
    );
    assert.deepStrictEqual(
      hitsterWinner.players.map(player => [player.name, player.score]),
      [
        ['Biel', 1],
        ['Ada', 2]
      ]
    );
    assert.deepStrictEqual(hitsterWinner.winners, ['p2']);
    const { closeGame } = require('../server/services/game-service');
    const closingHitster = {
      id: 'HITCLOSE',
      groupId: 'HITCLOSE',
      hostId: null,
      gameType: 'hitster-hits',
      config: {},
      playlist: { id: 'hits-test', name: 'Hits', songs: [] },
      cardFields: [],
      status: 'lobby',
      paused: false,
      createdAt: Date.now(),
      rounds: [
        {
          extra: {
            hitster: {
              answers: [
                { playerId: 'p1', correct: true },
                { playerId: 'p2', correct: true }
              ]
            }
          }
        }
      ],
      players: [
        { id: 'p1', name: 'Ada' },
        { id: 'p2', name: 'Biel' }
      ]
    };
    await assert.rejects(closeGame(closingHitster, { id: 'host-test', testBypass: true }), error => error.status === 400);
    assert.strictEqual(closingHitster.status, 'lobby', 'Hitster no es tanca sense guanyador seleccionat');
    const closedHitster = await closeGame(closingHitster, { id: 'host-test', testBypass: true }, null, 'p2');
    assert.deepStrictEqual(closedHitster.finalResults.winners, ['p2']);
    assert.deepStrictEqual(
      closedHitster.finalResults.players.map(player => [player.name, player.score]),
      [
        ['Biel', 1],
        ['Ada', 1]
      ]
    );
    const bingoWinner = finalResultsFor(
      {
        gameType: 'bingo',
        players: [
          { id: 'p1', name: 'Ada', card: { cells: [{ number: 1 }] } },
          { id: 'p2', name: 'Biel', card: { cells: [{ number: 1 }, { number: 2 }] } }
        ],
        rounds: [{ playlistNumber: 1 }, { playlistNumber: 2 }]
      },
      null,
      'p1'
    );
    assert.deepStrictEqual(
      bingoWinner.players.map(player => [player.name, player.score]),
      [
        ['Ada', 1],
        ['Biel', 2]
      ]
    );
    assert.deepStrictEqual(bingoWinner.winners, ['p1']);
    const carrera = finalResultsFor(
      {
        gameType: 'carrera',
        players: [
          { id: 'p1', name: 'Ada' },
          { id: 'p2', name: 'Biel' }
        ]
      },
      { scores: { p1: 3, p2: 8 } }
    );
    assert.deepStrictEqual(
      carrera.players.map(player => [player.name, player.score]),
      [
        ['Biel', 8],
        ['Ada', 3]
      ]
    );
    const carreraFromState = finalResultsFor({ gameType: 'carrera', players: [] }, { scores: { p1: 7 }, playerNames: { p1: 'Ada' } });
    assert.deepStrictEqual(
      carreraFromState.players.map(player => [player.name, player.score]),
      [['Ada', 7]]
    );
    const { carreraStates } = require('../server/state');
    const { getGameView } = require('../server/services/game-service');
    const legacyCarrera = {
      id: 'CARLEG',
      hostId: 'host-test',
      gameType: 'carrera',
      config: {},
      status: 'finished',
      playlist: { songs: [] },
      players: [{ id: 'p1', name: 'Ada' }],
      rounds: [],
      finalResults: { gameType: 'carrera', players: [], winners: [] }
    };
    carreraStates.set('CARLEG', { version: 1, state: { scores: { p1: 7 }, playerNames: { p1: 'Ada' } } });
    const repairedCarrera = await getGameView(legacyCarrera, 'screen');
    assert.deepStrictEqual(
      repairedCarrera.finalResults.players.map(player => [player.name, player.score]),
      [['Ada', 7]]
    );
    const repairedCarreraPlayer = await getGameView(legacyCarrera, 'player', { playerId: 'p1' });
    assert.deepStrictEqual(repairedCarreraPlayer.finalResults, repairedCarrera.finalResults, 'Carrera player rep la classificació final');
    assert.strictEqual(repairedCarreraPlayer.playerOutcome, 'winner', 'Carrera player rep el resultat autoritatiu');
    const legacyBingo = {
      id: 'BING01',
      hostId: 'host-test',
      gameType: 'bingo',
      config: {},
      status: 'finished',
      playlist: { songs: [] },
      players: [
        {
          id: 'p1',
          name: 'Ada',
          card: {
            cells: [
              { number: 1, marked: true },
              { number: 2, marked: false }
            ]
          }
        },
        { id: 'p2', name: 'Biel', card: { cells: [{ number: 3, marked: true }] } }
      ],
      rounds: [],
      finalResults: { gameType: 'bingo', players: [], winners: [] }
    };
    const repairedBingo = await getGameView(legacyBingo, 'screen');
    assert.deepStrictEqual(
      repairedBingo.finalResults.players.map(player => [player.name, player.score]),
      [
        ['Ada', 1],
        ['Biel', 1]
      ]
    );
    for (const action of ['start', 'draw', 'pause', 'resume', 'reveal', 'playlist', 'join', 'mark'])
      assert.strictEqual((await call(base, `/api/games/${id}/${action}`, { name: 'Ana' })).status, 409, action);
    const { listOpenGames, saveGame } = require('../server/db/repositories');
    const hostId = 'host-test';
    const base0 = {
      groupId: null,
      hostId,
      playlist: { name: 'P', songs: [] },
      cardFields: [],
      drawn: [],
      createdAt: Date.now(),
      players: []
    };
    for (const [gid, status] of [
      ['LOB001', 'lobby'],
      ['PLY001', 'playing'],
      ['FIN001', 'finished']
    ])
      await saveGame({ ...base0, id: gid, groupId: gid, status });
    assert.deepStrictEqual(
      (await listOpenGames(hostId)).map(item => item.id),
      ['PLY001']
    );
    console.log(`Finished game test OK · partida ${id}`);
  } finally {
    server.close();
  }
}
main().catch(error => {
  console.error(error);
  process.exit(1);
});
