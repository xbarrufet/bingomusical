// Bucle de precàrrega del wizard: continua des de `done`, espera quan LRCLIB limita i es pot cancel·lar.
const assert = require('assert');

async function run(batches, { cancelAfter = Infinity } = {}) {
  const { runLyricsPrefetch } = await import('../public/js/lyrics-prefetch.js');
  const log = { offsets: [], progress: [], waits: [], empty: false };
  let calls = 0;
  let current = true;
  return runLyricsPrefetch({
    fetchBatch: async offset => {
      log.offsets.push(offset);
      calls++;
      if (calls >= cancelAfter) current = false;
      return batches.shift();
    },
    onProgress: (p, { empty } = {}) => {
      if (empty) log.empty = true;
      else log.progress.push(p.done);
    },
    onPause: ms => log.waits.push(['pausa', ms]),
    wait: async ms => {
      log.waits.push(['espera', ms]);
    },
    isCurrent: () => current
  }).then(() => log);
}

(async () => {
  // Camí normal: avança fins a done == total
  let log = await run([
    { total: 5, done: 3 },
    { total: 5, done: 5 }
  ]);
  assert.deepStrictEqual(log.offsets, [0, 3]);
  assert.deepStrictEqual(log.progress, [3, 5]);
  assert.deepStrictEqual(log.waits, []);

  // LRCLIB limita: espera retryAfterMs, no avança i continua des de la primera cançó no processada
  log = await run([
    { total: 6, done: 3 },
    { total: 6, done: 3, rateLimited: true, retryAfterMs: 12000 },
    { total: 6, done: 6 }
  ]);
  assert.deepStrictEqual(log.offsets, [0, 3, 3], 'reprèn des de done');
  assert.deepStrictEqual(log.waits, [
    ['pausa', 12000],
    ['espera', 12000]
  ]);
  assert.deepStrictEqual(log.progress, [3, 3, 6]);

  // Sense lletres (total 0): s'amaga i s'acaba
  log = await run([{ total: 0, done: 0 }]);
  assert.strictEqual(log.empty, true);
  assert.deepStrictEqual(log.offsets, [0]);

  // Cancel·lació: una precàrrega nova talla l'anterior sense més peticions
  log = await run(
    [
      { total: 9, done: 3 },
      { total: 9, done: 6 },
      { total: 9, done: 9 }
    ],
    { cancelAfter: 2 }
  );
  assert.deepStrictEqual(log.offsets, [0, 3]);

  console.log('Lyrics prefetch loop test OK · continuïtat, pausa de LRCLIB i cancel·lació');
})().catch(error => {
  console.error('Lyrics prefetch loop test ERROR:', error);
  process.exit(1);
});
