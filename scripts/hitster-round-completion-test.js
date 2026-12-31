require('./helpers/only-mode')('local');
process.env.BINGO_MODE = 'local';
process.env.NODE_ENV = 'test';
for (const key of ['SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY'])
  process.env[key] = '';

const assert = require('assert');
const { currentRound, hitsterOf } = require('../server/rounds');
const {
  answerHitster,
  getGameView,
  resolveHitsterAnswer,
  revealHitsterRound,
  startHitsterRound
} = require('../server/services/game-service');

const soundtrack = { mediaType: 'movie', title: 'Pel·lícula', releaseYear: 2020, directors: [], cast: [] };
const game = (id, players, deadlineAt = Date.now() + 60000) => ({
  id,
  gameType: 'hitster-bso',
  hostId: null,
  config: { difficulty: 'basic', songSeconds: 25 },
  status: 'playing',
  paused: false,
  revealed: false,
  playlist: { id: 'unit', name: 'Unit', songs: [] },
  cardFields: [],
  maxSongs: 0,
  rounds: [
    {
      id: `${id}-round`,
      number: 1,
      playlistNumber: null,
      song: { title: 'Cançó', artist: 'Banda sonora' },
      startedAt: Date.now(),
      revealed: false,
      deadlineAt,
      extra: {
        hitster: {
          kind: 'bso',
          soundtrack,
          color: 'yellow',
          question: { type: 'title', text: 'Títol?' },
          status: 'answering',
          answers: [],
          requiredPlayerIds: players.map(player => player.id)
        }
      }
    }
  ],
  players,
  hitster: {}
});

async function main() {
  const players = [
    { id: 'p1', name: 'Ana' },
    { id: 'p2', name: 'Berta' }
  ];
  const active = game('UNIT01', players);
  await answerHitster(active, { playerId: 'p1', value: 'Resposta 1' });
  await answerHitster(active, { playerId: 'p2', value: 'Resposta 2' });
  // Tots han respost: la ronda continua oberta fins que es revela.
  assert.strictEqual(hitsterOf(currentRound(active)).status, 'answering');
  await assert.rejects(() => resolveHitsterAnswer(active, { playerId: 'p1', correct: true }), /revelar/);

  // Deadline: només es pausa (una vegada) i la ronda segueix oberta.
  const expired = game('UNIT02', players, Date.now() - 1);
  const view = await getGameView(expired, 'admin');
  assert.strictEqual(view.hitster.round.status, 'answering');
  assert.ok(hitsterOf(currentRound(expired)).pauseRequestedAt);
  const firstPause = hitsterOf(currentRound(expired)).pauseRequestedAt;
  await getGameView(expired, 'admin');
  assert.strictEqual(hitsterOf(currentRound(expired)).pauseRequestedAt, firstPause);
  assert.strictEqual(view.hitster.round.startOffsetMs, undefined);
  // Es pot respondre després de la pausa fins que es revela.
  await answerHitster(expired, { playerId: 'p1', value: 'Tard' });

  // Revela: tanca respostes, mostra solució, idempotent.
  await revealHitsterRound(expired);
  assert.strictEqual(hitsterOf(currentRound(expired)).status, 'revealed');
  assert.ok(hitsterOf(currentRound(expired)).solution);
  await revealHitsterRound(expired);
  assert.strictEqual(hitsterOf(currentRound(expired)).status, 'revealed');
  await assert.rejects(() => answerHitster(expired, { playerId: 'p2', value: 'Molt tard' }), /temps de resposta|ronda/);

  // La cançó següent queda bloquejada fins revelar.
  await assert.rejects(() => startHitsterRound(active, { id: 'org' }), /pregunta activa|encara no|Ja hi ha/);
  console.log('Hitster round completion test OK · deadline pausa, tots han respost no tanca, revela i bloqueig');
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
