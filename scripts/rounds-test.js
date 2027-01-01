// Model de ronda: historial, cançó comuna, temps opcional, vista pública derivada i esborrat en tancar.
require('./helpers/only-mode')('local');
process.env.BINGO_MODE = 'local';
process.env.NODE_ENV = 'test';
for (const key of ['SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY'])
  process.env[key] = '';

const assert = require('assert');
const rounds = require('../server/rounds');
const { publicGame } = require('../server/game');
const { getGame } = require('../server/games-catalog');
const { closeGame } = require('../server/services/game-service');
const { hydrateGame } = require('../server/db/repositories');

const baseGame = (gameType, config = {}) => ({
  id: 'ROUND1',
  gameType,
  config,
  status: 'lobby',
  paused: false,
  playlist: { id: 'p', name: 'P', songs: [] },
  cardFields: [],
  maxSongs: 10,
  rounds: [],
  players: [],
  createdAt: Date.now()
});

function testHistoryAndCurrent() {
  const game = baseGame('bingo');
  assert.strictEqual(rounds.currentRound(game), null);
  const first = rounds.startRound(game, {
    playlistNumber: 7,
    song: { title: 'A', artist: 'X', image: 'a.jpg', spotifyUri: 'spotify:track:a' }
  });
  const second = rounds.startRound(game, { playlistNumber: 3, song: { title: 'B', artist: 'Y', year: 1999 } });
  assert.strictEqual(rounds.currentRound(game), second);
  assert.deepStrictEqual([first.number, second.number], [1, 2]);
  assert.strictEqual(first.song.cover, 'a.jpg', 'la portada es normalitza a song.cover');
  assert.strictEqual(first.song.uri, 'spotify:track:a');
  assert.strictEqual(first.deadlineAt, undefined, 'sense temps per cançó no hi ha deadlineAt');
}

function testPublicDrawnIsDerived() {
  const game = baseGame('bingo');
  rounds.startRound(game, { playlistNumber: 7, song: { title: 'A', artist: 'X' }, status: 'revealed' });
  rounds.startRound(game, { playlistNumber: 3, song: { title: 'B', artist: 'Y' } });
  const admin = publicGame(game, 'admin');
  assert.deepStrictEqual(
    admin.drawn.map(song => [song.number, song.playlistNumber, song.title, song.revealed]),
    [
      [1, 7, 'A', true],
      [2, 3, 'B', false]
    ]
  );
  assert.deepStrictEqual(publicGame(game, 'player').drawn, [{ playlistNumber: 7 }, { playlistNumber: 3 }]);
  assert.deepStrictEqual(publicGame(game, 'screen').drawn[1], {}, 'la TV no veu la cançó sense revelar');
}

function testPlaylistNumberFallsBackToOrder() {
  const game = baseGame('discovery');
  rounds.startRound(game, { song: { title: 'K', artist: 'Z' }, status: 'revealed' });
  const [item] = publicGame(game, 'admin').drawn;
  assert.strictEqual(item.playlistNumber, 1);
  assert.ok(!('requestedBy' in item) && !('requestId' in item), 'drawn ja no porta camps de Karaoke');
}

function testHitsterRoundsAreNotDrawn() {
  const game = baseGame('hitster-hits', { difficulty: 'basic', songSeconds: 25 });
  game.hitster = {};
  rounds.startRound(game, {
    song: { title: 'H', artist: 'Q' },
    extra: { hitster: { kind: 'music', soundtrack: { id: 'abc', trackTitle: 'H' }, color: 'green', answers: [] } }
  });
  game.status = 'playing';
  game.playback = { startedAt: Date.now(), pausedAt: null, pausedMs: 0, offsetMs: 0 };
  const view = publicGame(game, 'admin');
  assert.ok(view.playback, 'Hitster té rellotge de reproducció a la vista pública');
  assert.deepStrictEqual(view.drawn, [], 'Hitster no emet drawn');
  assert.strictEqual(view.hitster.round.color, 'green');
  assert.strictEqual(view.hitster.round.number, 1);
  assert.strictEqual(typeof view.hitster.round.deadlineAt, 'number', 'Hitster té sempre deadlineAt');
  assert.deepStrictEqual(rounds.usedSoundtrackIds(game), ['abc'], 'els ids jugats es deriven de les rondes');
}

function testRoundTimer() {
  const bingo = baseGame('bingo', { songSeconds: 30 });
  assert.strictEqual(publicGame(bingo, 'admin').timer, null, 'sense ronda no hi ha compte enrere');
  const round = rounds.startRound(bingo, { playlistNumber: 1, song: { title: 'A', artist: 'X' }, startedAt: 1000 });
  assert.strictEqual(round.deadlineAt, 31000);
  const timer = publicGame(bingo, 'admin').timer;
  assert.deepStrictEqual([timer.seconds, timer.deadlineAt, timer.pausedAt], [30, 31000, null]);
  assert.strictEqual(publicGame(bingo, 'player').timer, undefined, 'el jugador no rep el temps');

  rounds.pauseRoundTimer(round, 5000);
  rounds.resumeRoundTimer(round, 9000);
  assert.strictEqual(round.deadlineAt, 35000, 'en reprendre es conserva el temps restant');
  assert.strictEqual(round.timerPausedAt, null);

  const untimed = baseGame('bingo');
  rounds.startRound(untimed, { playlistNumber: 1, song: { title: 'A', artist: 'X' } });
  assert.strictEqual(publicGame(untimed, 'admin').timer, null, 'sense temps per cançó no hi ha compte enrere');
}

function testSongSecondsConfig() {
  for (const id of ['bingo', 'discovery']) {
    const definition = getGame(id);
    const none = definition.normalizeConfig({});
    assert.strictEqual('songSeconds' in none, false, `${id}: buit vol dir sense temps`);
    assert.deepStrictEqual(definition.validate(none, { songCount: 90 }), []);
    assert.strictEqual(definition.normalizeConfig({ songSeconds: '30' }).songSeconds, 30);
    for (const bad of ['0', '601', 'abc', '2.5']) {
      const errors = definition.validate(definition.normalizeConfig({ songSeconds: bad }), { songCount: 90 });
      assert.ok(
        errors.some(error => error.field === 'songSeconds'),
        `${id}: ${bad} és invàlid`
      );
    }
    assert.deepStrictEqual(definition.validate(definition.normalizeConfig({ songSeconds: 600 }), { songCount: 90 }), []);
  }
}

async function testCloseDropsRounds() {
  const game = baseGame('discovery');
  game.hostId = null;
  rounds.startRound(game, { playlistNumber: 1, song: { title: 'A', artist: 'X' } });
  const view = await closeGame(game, { id: 'org', testBypass: true });
  assert.strictEqual(view.status, 'finished');
  assert.deepStrictEqual(game.rounds, [], 'els resultats de partides tancades no es guarden');
}

function testHydrateReadsRounds() {
  const row = {
    id: 'ROUND2',
    group_id: 'ROUND2',
    game_type: 'bingo',
    status: 'playing',
    created_at: new Date().toISOString(),
    playlist_snapshot: { songs: [] }
  };
  assert.deepStrictEqual(hydrateGame(row, [], []).rounds, []);
  const stored = [{ id: 'r', number: 1, song: { title: 'A' } }];
  assert.deepStrictEqual(hydrateGame({ ...row, rounds: stored }, [], []).rounds, stored);
  // Fila de Supabase amb rondes antigues (`revealed` a la ronda): es carreguen amb `status` i sense el camp antic
  const old = hydrateGame({ ...row, revealed: true, rounds: [{ id: 'o', number: 1, song: { title: 'A' }, revealed: true }] }, [], []);
  assert.strictEqual(old.rounds[0].status, 'revealed');
  assert.strictEqual('revealed' in old.rounds[0], false);
  assert.strictEqual('revealed' in old, false, 'la partida ja no porta `revealed`');
}

function testRevealStatus() {
  const bingo = baseGame('bingo');
  assert.strictEqual(publicGame(bingo, 'admin').revealed, false, 'sense ronda no hi ha res revelat');
  const round = rounds.startRound(bingo, { playlistNumber: 1, song: { title: 'A', artist: 'X' } });
  assert.strictEqual(round.status, 'answering');
  assert.strictEqual('revealed' in round, false, 'la ronda ja no desa `revealed`');
  assert.strictEqual(publicGame(bingo, 'admin').revealed, false);
  round.status = 'revealed';
  assert.strictEqual(publicGame(bingo, 'admin').revealed, true);
  assert.strictEqual(publicGame(bingo, 'admin').drawn[0].revealed, true);

  // Hitster: «revelada» és qualsevol estat que no sigui `answering` (inclòs `confirmed`)
  const hitster = baseGame('hitster-bso');
  hitster.hitster = {};
  const hitsterRound = rounds.startRound(hitster, {
    song: { title: 'H', artist: 'Q' },
    extra: { hitster: { kind: 'bso', soundtrack: { id: 'x' }, color: 'green', answers: [] } }
  });
  assert.strictEqual(publicGame(hitster, 'admin').revealed, false);
  assert.strictEqual(publicGame(hitster, 'admin').hitster.round.status, 'answering');
  for (const status of ['revealed', 'confirmed']) {
    hitsterRound.status = status;
    assert.strictEqual(publicGame(hitster, 'admin').revealed, true, status);
    assert.strictEqual(publicGame(hitster, 'admin').hitster.round.status, status);
  }
}

function testNormalizeLegacyRoundStatus() {
  const legacy = () => ({
    revealed: true,
    rounds: [
      { number: 1, song: {}, revealed: true },
      { number: 2, song: {}, revealed: false, extra: { hitster: { status: 'confirmed', color: 'green' } } },
      { number: 3, song: {}, revealed: false },
      { number: 4, song: {}, revealed: false }
    ]
  });
  const game = rounds.normalizeRoundStatus(legacy());
  assert.deepStrictEqual(
    game.rounds.map(round => round.status),
    ['revealed', 'confirmed', 'answering', 'revealed'],
    "cada ronda es deriva de round.revealed, de extra.hitster.status o, a l'última, de game.revealed"
  );
  assert.ok(
    game.rounds.every(round => !('revealed' in round)),
    "el camp antic de la ronda s'elimina"
  );
  assert.strictEqual('status' in game.rounds[1].extra.hitster, false, "extra.hitster.status s'elimina");
  assert.strictEqual('revealed' in game, false, "game.revealed s'elimina");
  const again = JSON.stringify(game);
  assert.strictEqual(JSON.stringify(rounds.normalizeRoundStatus(game)), again, 'és idempotent');
  const fresh = rounds.normalizeRoundStatus({ rounds: [{ number: 1, song: {}, status: 'answering' }] });
  assert.strictEqual(fresh.rounds[0].status, 'answering', 'una ronda amb estat no es toca');
}

async function main() {
  testHistoryAndCurrent();
  testPublicDrawnIsDerived();
  testPlaylistNumberFallsBackToOrder();
  testHitsterRoundsAreNotDrawn();
  testRoundTimer();
  testSongSecondsConfig();
  await testCloseDropsRounds();
  testHydrateReadsRounds();
  testRevealStatus();
  testNormalizeLegacyRoundStatus();
  console.log('Rounds test OK · historial, vista derivada, temps opcional, tancament i hidratació');
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
