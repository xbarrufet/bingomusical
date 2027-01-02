const test = require('node:test');
const assert = require('node:assert/strict');
process.env.SUPABASE_URL = '';
process.env.SUPABASE_SECRET_KEY = '';
process.env.SUPABASE_SERVICE_ROLE_KEY = '';
const { carreraStates } = require('../server/state');
const { getCarreraState, compareAndSwapCarreraState } = require('../server/db/carrera-state');
const {
  initialCarreraState,
  startCarreraRound,
  enqueueBuzz,
  adjudicate,
  pointsForWrongAnswers
} = require('../server/services/carrera-rules');
const { createCarreraPublisher } = require('../server/services/carrera-realtime');
const { hydrateGame } = require('../server/db/repositories-common');

test('Carrera persists state with compare-and-swap and reloads the winning version', async () => {
  carreraStates.clear();
  const initial = initialCarreraState();
  assert.equal(await compareAndSwapCarreraState('A1B2C3', -1, initial), true);
  const [first, second] = await Promise.all([
    compareAndSwapCarreraState('A1B2C3', 0, { ...initial, status: 'playing' }),
    compareAndSwapCarreraState('A1B2C3', 0, { ...initial, status: 'answering' })
  ]);
  assert.equal(Number(first) + Number(second), 1);
  const saved = await getCarreraState('A1B2C3');
  assert.equal(saved.version, 1);
  assert.ok(['playing', 'answering'].includes(saved.state.status));
});

test('Carrera queues buzzers while paused, preserves order, and does not add a player twice', () => {
  const song = { number: 2, title: 'Track', artist: 'Artist' };
  let state = startCarreraRound(initialCarreraState(), song, 1000);
  const first = enqueueBuzz(state, { id: 'p1', name: 'Laia' }, 5000);
  state = first.state;
  assert.equal(first.pause, true);
  assert.equal(state.status, 'answering');
  state = enqueueBuzz(state, { id: 'p2', name: 'Pau' }, 6000).state;
  const duplicate = enqueueBuzz(state, { id: 'p2', name: 'Pau' }, 7000);
  assert.equal(duplicate.accepted, false);
  assert.deepEqual(
    state.queue.map(item => item.playerId),
    ['p1', 'p2']
  );
  assert.deepEqual(state.playerNames, { p1: 'Laia', p2: 'Pau' });
  assert.equal(state.queue[1].elapsedMs, 4000);
  const next = startCarreraRound(state, { number: 3, title: 'Next track' }, 8000);
  assert.deepEqual(next.playerNames, { p1: 'Laia', p2: 'Pau' });
});

test('An incorrect answer hands off to the next buzzer and resumes only when the queue is empty', () => {
  let state = startCarreraRound(initialCarreraState(), { number: 1, title: 'Track' }, 1000);
  state = enqueueBuzz(state, { id: 'p1', name: 'Laia' }, 4000).state;
  state = enqueueBuzz(state, { id: 'p2', name: 'Pau' }, 6000).state;
  const handoff = adjudicate(state, false, 8000);
  assert.equal(handoff.resume, false);
  assert.equal(handoff.state.currentPlayerId, 'p2');
  assert.deepEqual(handoff.state.excludedPlayerIds, ['p1']);
  const resumed = adjudicate(handoff.state, false, 10000);
  assert.equal(resumed.resume, true);
  assert.equal(resumed.state.status, 'playing');
  assert.equal(resumed.state.playStartedAt, 10000);
});

test('Carrera awards 10, 7, 4, then a minimum of 1 point by answer order', () => {
  assert.equal(pointsForWrongAnswers(0), 10);
  assert.equal(pointsForWrongAnswers(1), 7);
  assert.equal(pointsForWrongAnswers(2), 4);
  assert.equal(pointsForWrongAnswers(3), 1);
  assert.equal(pointsForWrongAnswers(4), 1);
  let state = startCarreraRound(initialCarreraState(), { number: 1, title: 'Track' }, 1000);
  state = enqueueBuzz(state, { id: 'p1', name: 'Laia' }, 7000).state;
  const correct = adjudicate(state, true, 60000);
  assert.equal(correct.points, 10);
  assert.equal(correct.state.scores.p1, 10);
  const lateCorrect = adjudicate({ ...state, excludedPlayerIds: ['a', 'b', 'c'] }, true, 60000);
  assert.equal(lateCorrect.points, 1);
});

test('Carrera publisher waits for the channel and emits only the version hint', async () => {
  const sent = [];
  const client = {
    channel: name => ({
      name,
      subscribe: callback => queueMicrotask(() => callback('SUBSCRIBED')),
      send: async event => {
        sent.push({ name, event });
        return 'ok';
      }
    }),
    removeChannel: async () => {}
  };
  const publish = createCarreraPublisher(client);
  assert.equal(await publish('a1b2c3', 7), true);
  assert.equal(sent[0].name, 'carrera:A1B2C3');
  assert.equal(sent[0].event.event, 'state-change');
  assert.deepEqual(sent[0].event.payload.version, 7);
});

test('Supabase hydration preserves the declared song count for an unloaded Spotify playlist', () => {
  const game = hydrateGame(
    {
      id: 'A1B2C3',
      game_type: 'carrera',
      game_config: { lyrics: 'off' },
      playlist_snapshot: { id: 'spotify-abc', name: 'Playlist', songCount: 48, songs: [] },
      status: 'lobby',
      rounds: [],
      created_at: new Date().toISOString()
    },
    [],
    []
  );
  assert.equal(game.maxSongs, 48);
});
