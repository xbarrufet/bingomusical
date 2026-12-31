// Precàrrega de 90 cançons amb rellotge accelerat: ritme, recuperació d'un 429 i prioritat de la cançó que sona.
process.env.NODE_ENV = 'test'; // logger en silenci
for (const key of ['SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY']) process.env[key] = '';
const assert = require('assert');
const lyrics = require('../server/lyrics/lyrics');
const { createLrclibClient } = require('../server/lyrics/lrclib-client');

const BASE = Date.parse('2030-01-01T00:00:00Z');
(async () => {
  const { runLyricsPrefetch } = await import('../public/js/lyrics-prefetch.js');
  let t = 0;
  const calls = [];
  let live = null;
  let liveStartedAt = null;
  const client = createLrclibClient({
    now: () => BASE + t,
    sleep: async ms => {
      t += ms;
    },
    random: () => 0,
    env: { LRCLIB_BASE_URL: 'http://lrclib.test' },
    fetchImpl: async url => {
      const track = new URL(url).searchParams.get('track_name');
      calls.push({ t, track });
      const n = calls.length;
      // Al 10è intent arriba l'extracció d'una cançó mentre la precàrrega continua
      if (n === 10) {
        liveStartedAt = n;
        live = lyrics.ensureLyrics({ title: 'Cançó que sona', artist: 'Directe' }, { client });
      }
      if (n === 40) return { status: 429, ok: false, headers: { get: () => '20' }, json: async () => ({}) };
      return {
        status: 200,
        ok: true,
        headers: { get: () => null },
        json: async () => [{ duration: 100, instrumental: false, syncedLyrics: '[00:01.00] vers', plainLyrics: 'vers' }]
      };
    }
  });
  lyrics.memoryCache.clear();
  const songs = Array.from({ length: 90 }, (_, i) => ({ title: `Cançó ${i}`, artist: `Artista ${i}` }));
  const game = { gameType: 'bingo', config: { lyrics: 'always' }, playlist: { songs } };

  let last;
  let paused = 0;
  await runLyricsPrefetch({
    fetchBatch: offset => lyrics.prefetchBatch(game, { offset, budgetMs: 8000 }, { client }),
    onProgress: p => {
      last = p;
    },
    onPause: () => {
      paused++;
    },
    wait: async ms => {
      t += ms;
    },
    isCurrent: () => true
  });
  const liveResult = await live;

  assert.strictEqual(last.done, 90);
  assert.strictEqual(last.found, 90);
  assert.strictEqual(last.pending, 0);
  assert.strictEqual(paused, 1, "una pausa per l'únic 429");
  assert.strictEqual(liveResult.status, 'found', 'la lletra de la cançó que sona arriba');
  const liveCall = calls.findIndex(call => call.track === 'Cançó que sona') + 1;
  assert.ok(
    liveCall > 0 && liveCall <= liveStartedAt + 2,
    `la cançó que sona s'ha servit abans de la precàrrega pendent (petició ${liveCall})`
  );

  const times = calls.map(call => call.t);
  for (let i = 1; i < times.length; i++) assert.ok(times[i] - times[i - 1] >= 300, 'separació mínima');
  for (let i = 0; i + 60 < times.length; i++)
    assert.ok(times[i + 60] - times[i] >= 60000, `no més de 60 peticions en un minut (finestra ${i})`);
  const afterLimit = times[40] - times[39];
  assert.ok(afterLimit >= 20000, `després del 429 no es demana res durant la pausa (${afterLimit} ms)`);
  console.log(
    `LRCLIB integration test OK · ${calls.length} peticions en ${Math.round(times.at(-1) / 1000)} s simulats, 1 pausa, cançó en directe a la petició ${liveCall}`
  );
})().catch(error => {
  console.error('LRCLIB integration test ERROR:', error);
  process.exit(1);
});
