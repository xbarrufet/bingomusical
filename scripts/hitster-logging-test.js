require('./helpers/only-mode')('local');
// Esdeveniments de rondes de Hitster als logs: preparació, error, resposta, deadline, revelació, validació i confirmació.
process.env.NODE_ENV = 'test';
process.env.BINGO_TEST_AUTH_BYPASS = '1';
for (const key of ['SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY'])
  process.env[key] = '';

const assert = require('assert');
const http = require('http');
const { captureLogs } = require('./helpers/log-capture');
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
    const imported = await call(base, '/api/hitster/soundtracks/import', [
      { media_type: 'movie', spotify_id: '12345678901', track_title: 'Theme', title: 'Film', release_year: 1996 },
      { media_type: 'series', spotify_id: '12345678902', track_title: 'Theme 2', title: 'Series', release_year: 2001 }
    ]);
    assert.ok(imported.status < 300, 'import del catàleg');
    const game = (await call(base, '/api/games', { gameType: 'hitster-bso', config: { difficulty: 'basic', songSeconds: 2 } })).data;
    assert.strictEqual(events('game.created').at(-1).gameType, 'hitster-bso');
    const ana = (await call(base, `/api/games/${game.id}/join`, { name: 'Ana' })).data;
    await call(base, `/api/games/${game.id}/start`, {});
    assert.strictEqual(events('card.generated').at(-1).playerId, ana.player.id);

    // Ronda preparada (sense Spotify configurat, la reproducció falla i es registra)
    const round = (await call(base, `/api/games/${game.id}/hitster/round`, {})).data;
    const [prepared] = events('hitster.round_prepared');
    assert.strictEqual(prepared.gameId, game.id);
    assert.strictEqual(prepared.color, round.hitster.round.color);
    assert.ok(prepared.questionType);
    assert.ok(Number.isInteger(prepared.durationMs));
    assert.strictEqual(events('song.play_failed')[0].level, 'warn');

    // Preparació rebutjada mentre n'hi ha una d'activa
    assert.strictEqual((await call(base, `/api/games/${game.id}/hitster/round`, {})).status, 409);
    const failed = events('hitster.round_failed')[0];
    assert.strictEqual(failed.level, 'warn');
    assert.ok(failed.reason.includes('pregunta activa'));

    // Resposta d'un jugador
    const color = round.hitster.round.color;
    const value = { green: 'movie', pink: 'before', purple: 1990, yellow: 'Film', blue: 1996 }[color];
    assert.strictEqual(
      (await call(base, `/api/games/${game.id}/hitster/answer`, { playerId: ana.player.id, joinToken: ana.joinToken, value })).status,
      200
    );
    const [answer] = events('hitster.answer');
    assert.strictEqual(answer.playerId, ana.player.id);
    assert.strictEqual(answer.playerName, 'Ana');
    assert.strictEqual(answer.color, color);
    assert.ok(!capture.text().includes(ana.joinToken), 'el joinToken no ha d’aparèixer als logs');

    // Deadline: la pausa falla (sense Spotify) i es deixa com a warn
    await new Promise(resolve => setTimeout(resolve, 2200));
    await call(base, `/api/games/${game.id}?view=screen`, null, 'GET');
    const deadline = events('hitster.round_deadline');
    assert.strictEqual(deadline.length, 1, 'el deadline només es registra una vegada');
    assert.strictEqual(deadline[0].gameId, game.id);
    await call(base, `/api/games/${game.id}?view=screen`, null, 'GET');
    assert.strictEqual(events('hitster.round_deadline').length, 1);

    // Revelació, validació i confirmació
    await call(base, `/api/games/${game.id}/hitster/reveal`, {});
    assert.strictEqual(events('hitster.round_revealed')[0].answers, 1);
    await call(base, `/api/games/${game.id}/hitster/reveal`, {});
    assert.strictEqual(events('hitster.round_revealed').length, 1, 'revelar dues vegades només es registra una');
    assert.strictEqual((await call(base, `/api/games/${game.id}/hitster/resolve`, { playerId: ana.player.id, correct: true })).status, 200);
    const [validated] = events('hitster.answer_validated');
    assert.strictEqual(validated.playerId, ana.player.id);
    assert.strictEqual(validated.correct, true);
    assert.strictEqual((await call(base, `/api/games/${game.id}/hitster/confirm`, {})).status, 200);
    assert.strictEqual(events('hitster.round_confirmed')[0].gameId, game.id);
    console.log('Hitster logging test OK · ronda preparada/fallida, resposta, deadline, revelació, validació i confirmació');
  } finally {
    capture.restore();
    server.close();
    server.closeAllConnections?.();
  }
}

main().then(
  () => process.exit(0),
  error => {
    console.error(`Hitster logging test ERROR: ${error.stack}`);
    process.exit(1);
  }
);
