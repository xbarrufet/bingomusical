// Lletres i límits de LRCLIB: un 429 no es desa a la cache i la precàrrega és seqüencial, amb pressupost i pausa.
process.env.NODE_ENV = 'test'; // logger en silenci
for (const key of ['SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY']) process.env[key] = '';
const assert = require('assert');
const lyrics = require('../server/lyrics/lyrics');
const { createLrclibClient } = require('../server/lyrics/lrclib-client');

const BASE = Date.parse('2030-01-01T00:00:00Z');
function harness(script) {
  let t = 0;
  let calls = 0;
  const fetchImpl = async url => {
    calls++;
    const reply = script(calls, new URL(url));
    return {
      status: reply.status,
      ok: reply.status < 400,
      headers: { get: name => (reply.headers || {})[name.toLowerCase()] ?? null },
      json: async () => reply.body
    };
  };
  const client = createLrclibClient({
    fetchImpl,
    now: () => BASE + t,
    sleep: async ms => {
      t += ms;
    },
    random: () => 0,
    env: { LRCLIB_BASE_URL: 'http://lrclib.test' }
  });
  return {
    client,
    calls: () => calls,
    advance: ms => {
      t += ms;
    }
  };
}
const found = { status: 200, body: [{ duration: 100, instrumental: false, syncedLyrics: '[00:01.00] vers', plainLyrics: 'vers' }] };
const limited = { status: 429, headers: { 'retry-after': '20' } };
const songs = Array.from({ length: 8 }, (_, i) => ({ title: `Cançó ${i}`, artist: `Artista ${i}` }));
const game = { gameType: 'bingo', config: { lyrics: 'always' }, playlist: { songs } };

(async () => {
  // Un 429 a la lletra de la cançó que sona: error marcat, sense cache ni «no trobada»
  {
    lyrics.memoryCache.clear();
    const h = harness(() => ({ status: 429, headers: { 'retry-after': '1' } }));
    const result = await lyrics.ensureLyrics(songs[0], { client: h.client });
    assert.strictEqual(result.status, 'error');
    assert.strictEqual(result.rateLimited, true);
    assert.strictEqual(lyrics.memoryCache.size, 0, 'un 429 no es desa a la cache');
    const ok = harness(() => found);
    assert.strictEqual((await lyrics.ensureLyrics(songs[0], { client: ok.client })).status, 'found');
  }

  // Precàrrega dins del pressupost: el lot sencer (3 cançons), una per una, i la segona vegada tot a la cache
  {
    lyrics.memoryCache.clear();
    const h = harness(() => found);
    const first = await lyrics.prefetchBatch(game, { offset: 0 }, { client: h.client });
    assert.deepStrictEqual([first.done, first.total, first.fetched, first.found], [3, 8, 3, 3]);
    assert.strictEqual(first.rateLimited, undefined);
    assert.strictEqual(h.calls(), 3);
    const again = await lyrics.prefetchBatch(game, { offset: 0 }, { client: h.client });
    assert.strictEqual(again.done, 3);
    assert.strictEqual(again.fetched, 0);
    assert.strictEqual(h.calls(), 3, 'tot a la cache: cap petició a LRCLIB');
  }

  // Pressupost esgotat: es retorna amb les cançons processades fins llavors (com a mínim una)
  {
    lyrics.memoryCache.clear();
    const h = harness(() => found);
    const batch = await lyrics.prefetchBatch(game, { offset: 0, budgetMs: 0 }, { client: h.client });
    assert.strictEqual(batch.done, 1);
    assert.strictEqual(h.calls(), 1);
    assert.strictEqual(batch.rateLimited, undefined);
  }

  // LRCLIB limita a mig lot: done no avança per la cançó no consultada i la resposta ho indica
  {
    lyrics.memoryCache.clear();
    const h = harness(n => (n === 2 ? limited : found));
    const batch = await lyrics.prefetchBatch(game, { offset: 0 }, { client: h.client });
    assert.strictEqual(batch.done, 1);
    assert.strictEqual(batch.rateLimited, true);
    assert.ok(batch.retryAfterMs >= 19000);
    assert.strictEqual(batch.missing, 0);
    assert.strictEqual(lyrics.memoryCache.size, 1, 'només la cançó resolta és a la cache');
    const calls = h.calls();
    const during = await lyrics.prefetchBatch(game, { offset: 1 }, { client: h.client });
    assert.strictEqual(during.done, 1);
    assert.strictEqual(during.rateLimited, true);
    assert.strictEqual(h.calls(), calls, 'durant la pausa no es consulta LRCLIB');
    h.advance(25000);
    const resumed = await lyrics.prefetchBatch(game, { offset: 1 }, { client: h.client });
    assert.strictEqual(resumed.rateLimited, undefined);
    assert.strictEqual(resumed.done, 4);
  }

  console.log('Lyrics limits test OK · 429 sense cache, precàrrega seqüencial, pressupost i pausa');
})().catch(error => {
  console.error('Lyrics limits test ERROR:', error);
  process.exit(1);
});
