require('./helpers/only-mode')('local');
const assert = require('assert');
const { spawn } = require('child_process');

const port = 3114;
const base = `http://127.0.0.1:${port}`;
async function call(path, options = {}) {
  const response = await fetch(`${base}${path}`, options);
  const raw = await response.text();
  let data = {};
  try {
    data = raw ? JSON.parse(raw) : {};
  } catch {
    data = { raw };
  }
  if (!response.ok) throw new Error(`${options.method || 'GET'} ${path}: ${response.status} ${raw}`);
  return data;
}
async function waitForServer(process) {
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('El servidor no ha arrencat')), 8000);
    process.stdout.on('data', chunk => {
      if (chunk.toString().includes('Bingo Musical disponible')) {
        clearTimeout(timer);
        resolve();
      }
    });
    process.on('error', reject);
    process.on('exit', code => {
      if (code && code !== 0) reject(new Error(`Servidor acabat amb ${code}`));
    });
  });
}
const json = body => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

async function main() {
  const server = spawn(process.execPath, ['server.js'], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: String(port), BINGO_MODE: 'local', NODE_ENV: 'test', BINGO_TEST_AUTH_BYPASS: '1' },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  try {
    await waitForServer(server);
    await call(
      '/api/hitster/soundtracks/import',
      json([
        { media_type: 'movie', spotify_id: '12345678901', track_title: 'Theme', title: 'Film', release_year: 1996 },
        { media_type: 'series', spotify_id: '12345678902', track_title: 'Theme 2', title: 'Series', release_year: 2001 }
      ])
    );
    const game = await call('/api/games', json({ gameType: 'hitster-bso', config: { difficulty: 'basic', songSeconds: 2 } }));
    const ana = await call(`/api/games/${game.id}/join`, json({ name: 'Ana' }));
    const bia = await call(`/api/games/${game.id}/join`, json({ name: 'Bia' }));
    const started = await call(`/api/games/${game.id}/start`, json({}));
    assert.strictEqual(started.status, 'playing');
    assert.strictEqual(started.players[0].card.cells.length, 25);
    const freeCell = started.players[0].card.cells.find(cell => !cell.empty);
    await call(
      `/api/games/${game.id}/mark`,
      json({ playerId: ana.player.id, joinToken: ana.joinToken, cellId: freeCell.id, marked: true })
    );
    const unmarked = await call(
      `/api/games/${game.id}/mark`,
      json({ playerId: ana.player.id, joinToken: ana.joinToken, cellId: freeCell.id, marked: false })
    );
    assert.strictEqual(unmarked.cell.marked, false, 'El jugador ha de poder desmarcar una casella');
    const round = await call(`/api/games/${game.id}/hitster/round`, json({}));
    const color = round.hitster.round.color;
    const solution = round.hitster.round.soundtrack;
    const values = {
      green: solution.mediaType,
      pink: Number(solution.releaseYear) < 2000 ? 'before' : 'after',
      purple: Math.floor(Number(solution.releaseYear) / 10) * 10,
      yellow: solution.title,
      blue: solution.releaseYear
    };
    await call(`/api/games/${game.id}/hitster/answer`, json({ playerId: ana.player.id, joinToken: ana.joinToken, value: values[color] }));
    await new Promise(resolve => setTimeout(resolve, 2200));
    const paused = await call(`/api/games/${game.id}?view=screen`);
    assert.strictEqual(paused.hitster.round.status, 'answering', 'El deadline només pausa la cançó');
    await assert.rejects(() => call(`/api/games/${game.id}/hitster/round`, json({})), /409/, 'No es pot passar a la següent sense revelar');
    await call(`/api/games/${game.id}/hitster/reveal`, json({}));
    const revealed = await call(`/api/games/${game.id}?view=screen`);
    assert.strictEqual(revealed.hitster.round.status, 'revealed');
    assert.ok(revealed.hitster.round.pauseRequestedAt, 'El deadline ha de sol·licitar la pausa');
    const revealedAgain = await call(`/api/games/${game.id}?view=screen`);
    assert.strictEqual(
      revealedAgain.hitster.round.pauseRequestedAt,
      revealed.hitster.round.pauseRequestedAt,
      'La pausa ha de ser idempotent'
    );
    const playerView = await call(`/api/games/${game.id}?view=player&playerId=${encodeURIComponent(ana.player.id)}`);
    assert.strictEqual(playerView.hitster.round.myAnswer.status, ['yellow', 'blue'].includes(color) ? 'pending' : 'correct');
    let score = await call(`/api/games/${game.id}`);
    assert.strictEqual(
      (score.hitster.correctColors[ana.player.id] || []).includes(color),
      playerView.hitster.round.myAnswer.automaticCorrect === true,
      'La resposta automàtica correcta apunta el color'
    );
    await call(`/api/games/${game.id}/hitster/resolve`, json({ playerId: ana.player.id, correct: false }));
    score = await call(`/api/games/${game.id}`);
    assert.ok(!(score.hitster.correctColors[ana.player.id] || []).includes(color), 'Marcar la resposta incorrecta treu el color');
    await call(`/api/games/${game.id}/hitster/resolve`, json({ playerId: ana.player.id, correct: true }));
    score = await call(`/api/games/${game.id}`);
    assert.ok((score.hitster.correctColors[ana.player.id] || []).includes(color), 'Marcar la resposta correcta apunta el color');
    const beforeConfirm = await call(`/api/games/${game.id}`);
    const beforeCell = beforeConfirm.players.find(player => player.id === ana.player.id).card.cells.find(item => item.color === color);
    const markedBeforeConfirm = await call(
      `/api/games/${game.id}/mark`,
      json({ playerId: ana.player.id, joinToken: ana.joinToken, cellId: beforeCell.id, marked: true })
    );
    assert.strictEqual(markedBeforeConfirm.cell.marked, true, 'El marcatge no depèn de confirmar la ronda');
    const nextRound = await call(`/api/games/${game.id}/hitster/round`, json({}));
    assert.strictEqual(nextRound.hitster.round.status, 'answering', 'Es pot iniciar una pregunta sense confirmar l’anterior');
    assert.ok(bia.player.id);
    console.log('hitster BSO HTTP flow ok');
  } finally {
    server.kill('SIGTERM');
  }
}
main().catch(error => {
  console.error(`hitster BSO HTTP flow ERROR: ${error.message}`);
  process.exitCode = 1;
});
