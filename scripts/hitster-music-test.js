require('./helpers/only-mode')('local');
process.env.BINGO_MODE = 'local';
process.env.NODE_ENV = 'test';
const assert = require('assert');
const { spawn } = require('child_process');
const { hitsterMusicQuestion, hitsterMusicExpected, hitsterMusicAnswerCorrect } = require('../server/services/game-service');
const appSource = require('./helpers/frontend-source').frontendSource();
const port = 3127;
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
const json = body => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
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
  });
}
async function main() {
  const marker = appSource.match(/document\.querySelectorAll\('\[data-hitster-cell\]'\)[\s\S]*?\n  \};/);
  assert.ok(marker && !marker[0].includes('/api/games/'), 'La graella Hitster s’ha de modificar localment');
  const music = require('./fixtures/HITSTER_TEMAZOS.json');
  const entry = music.canciones[0];
  const publicEntry = {
    spotify_id: entry.spotify_id,
    cancion: entry.cancion,
    nombre: entry.nombre,
    tipo: entry.tipo,
    anio_publicacion: entry.anio_publicacion
  };
  const round = ({ color, difficulty = 'basic' }) => ({
    kind: 'music',
    color,
    difficulty,
    soundtrack: { trackTitle: entry.cancion, artistName: entry.nombre, artistType: entry.tipo, releaseYear: entry.anio_publicacion },
    question: hitsterMusicQuestion(color, null, difficulty)
  });
  assert.strictEqual(hitsterMusicQuestion('green', null, 'basic').type, 'artist_type');
  assert.strictEqual(hitsterMusicAnswerCorrect(round({ color: 'green' }), entry.tipo), true);
  assert.strictEqual(hitsterMusicAnswerCorrect(round({ color: 'yellow' }), entry.anio_publicacion + 4), true);
  assert.strictEqual(hitsterMusicAnswerCorrect(round({ color: 'yellow' }), entry.anio_publicacion + 5), false);
  assert.strictEqual(hitsterMusicAnswerCorrect(round({ color: 'blue' }), entry.anio_publicacion + 2), true);
  assert.strictEqual(hitsterMusicAnswerCorrect(round({ color: 'blue' }), entry.anio_publicacion + 3), false);
  assert.strictEqual(hitsterMusicAnswerCorrect(round({ color: 'pink', difficulty: 'expert' }), entry.anio_publicacion), true);
  const server = spawn(process.execPath, ['server.js'], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: String(port), BINGO_MODE: 'local', NODE_ENV: 'test', BINGO_TEST_AUTH_BYPASS: '1' },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  try {
    await waitForServer(server);
    const imported = await call('/api/hitster/music/import', json({ Hitster_bloque: 'Temazos', canciones: [publicEntry] }));
    const block = imported.block;
    const game = await call(
      '/api/games',
      json({ gameType: 'hitster-music', config: { difficulty: 'basic', songSeconds: 1, blockId: block.id }, players: [] })
    );
    const joined = await call(`/api/games/${game.id}/join`, json({ name: 'Ana' }));
    const started = await call(`/api/games/${game.id}/start`, json({}));
    assert.strictEqual(started.gameType, 'hitster-music');
    assert.strictEqual(started.players[0].card.cells.length, 25);
    const roundStarted = await call(`/api/games/${game.id}/hitster/round`, json({}));
    assert.strictEqual(roundStarted.hitster.round.status, 'answering');
    assert.ok(roundStarted.hitster.round.soundtrack.trackTitle);
    await new Promise(resolve => setTimeout(resolve, 1100));
    const revealed = await call(`/api/games/${game.id}?view=screen`);
    assert.strictEqual(revealed.hitster.round.status, 'revealed');
    assert.ok(revealed.hitster.round.solution.trackTitle);
    const cells = started.players[0].card.cells.slice(0, 5);
    for (const cell of cells)
      await call(
        `/api/games/${game.id}/mark`,
        json({ playerId: joined.player.id, joinToken: joined.joinToken, cellId: cell.id, marked: true })
      );
    const afterLine = await call(`/api/games/${game.id}`);
    assert.strictEqual(afterLine.status, 'playing');
    assert.ok(joined.player.id);
    console.log('Hitster music HTTP test OK · partida, bloc, ronda, playback i revelació');
  } finally {
    server.kill('SIGTERM');
  }
}
main().catch(error => {
  console.error(`Hitster music HTTP test ERROR: ${error.stack}`);
  process.exitCode = 1;
});
