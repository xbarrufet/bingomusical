require('./helpers/only-mode')('local');
process.env.BINGO_MODE = 'local';
process.env.NODE_ENV = 'test';
const assert = require('assert');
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
  console.log('Hitster music questions test OK · preguntes i correcció de Custom');
}
main().catch(error => {
  console.error(`Hitster music questions test ERROR: ${error.stack}`);
  process.exitCode = 1;
});
