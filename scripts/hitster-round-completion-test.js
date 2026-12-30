require('./helpers/only-mode')('simple');
process.env.BINGO_MODE = 'simple';
process.env.NODE_ENV = 'test';
for (const key of ['SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY'])
  process.env[key] = '';

const assert = require('assert');
const { answerHitster, getGameView } = require('../server/services/game-service');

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
  drawn: [],
  players,
  hitster: {
    usedSoundtrackIds: [],
    currentRound: {
      id: `${id}-round`,
      kind: 'bso',
      soundtrack,
      color: 'yellow',
      question: { type: 'title', text: 'Títol?' },
      startedAt: Date.now(),
      deadlineAt,
      status: 'answering',
      answers: [],
      requiredPlayerIds: players.map(player => player.id)
    }
  }
});

async function main() {
  const players = [
    { id: 'p1', name: 'Ana' },
    { id: 'p2', name: 'Berta' }
  ];
  const active = game('UNIT01', players);
  active.players.push({ id: 'late', name: 'Tardà' });
  await answerHitster(active, { playerId: 'p1', value: 'Resposta 1' });
  assert.strictEqual(active.hitster.currentRound.status, 'answering');
  await answerHitster(active, { playerId: 'p2', value: 'Resposta 2' });
  assert.strictEqual(active.hitster.currentRound.status, 'revealed');
  assert.deepStrictEqual(
    active.hitster.currentRound.answers.map(answer => answer.validationStatus),
    ['pending', 'pending']
  );
  await assert.rejects(() => answerHitster(active, { playerId: 'late', value: 'Resposta tardana' }), /temps de resposta|ronda/);

  const noPlayers = game('UNIT02', [], Date.now() - 1);
  const view = await getGameView(noPlayers, 'admin');
  assert.strictEqual(view.hitster.round.status, 'revealed');
  console.log('Hitster round completion test OK · totes respostes, pending, late join i deadline');
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
