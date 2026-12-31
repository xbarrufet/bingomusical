// Client LRCLIB: ritme, 429, reintents, prioritats i User-Agent, amb un rellotge fals (sense esperes reals).
process.env.NODE_ENV = 'test'; // logger en silenci
const assert = require('assert');
const { createLrclibClient, RateLimitedError, userAgent } = require('../server/lyrics/lrclib-client');

const BASE = Date.parse('2030-01-01T00:00:00Z');
function harness({ script = () => ({ status: 200, body: {} }), env = {}, random = () => 0, ...options } = {}) {
  let t = 0;
  let inFlight = 0;
  let maxInFlight = 0;
  const calls = [];
  const fetchImpl = async (url, init) => {
    inFlight++;
    maxInFlight = Math.max(maxInFlight, inFlight);
    await Promise.resolve();
    calls.push({ t, url: new URL(url), ua: init.headers['User-Agent'] });
    const reply = script(calls.length, calls.at(-1));
    inFlight--;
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
    random,
    env: { LRCLIB_BASE_URL: 'http://lrclib.test', ...env },
    ...options
  });
  return { client, calls, elapsed: () => t, maxInFlight: () => maxInFlight };
}
const get = (client, name, priority) => client.request('/api/get', { track_name: name }, { priority });

(async () => {
  // Ritme: 100 peticions amb màxim 60/min i 300 ms de separació; mai concurrents
  for (const env of [{}, { LRCLIB_MAX_PER_MINUTE: 'abc', LRCLIB_MIN_INTERVAL_MS: '-5' }]) {
    const h = harness({ env });
    await Promise.all(Array.from({ length: 100 }, (_, i) => get(h.client, `c${i}`)));
    const times = h.calls.map(call => call.t);
    assert.strictEqual(times.length, 100);
    for (let i = 1; i < times.length; i++) assert.ok(times[i] - times[i - 1] >= 300, 'separació mínima');
    for (let i = 0; i + 60 < times.length; i++) assert.ok(times[i + 60] - times[i] >= 60000, 'màxim 60 peticions per minut');
    assert.strictEqual(h.maxInFlight(), 1, 'mai dues peticions en curs');
  }
  // Valors vàlids configurats
  {
    const h = harness({ env: { LRCLIB_MAX_PER_MINUTE: '10', LRCLIB_MIN_INTERVAL_MS: '1000' } });
    await Promise.all(Array.from({ length: 25 }, (_, i) => get(h.client, `c${i}`)));
    const times = h.calls.map(call => call.t);
    for (let i = 0; i + 10 < times.length; i++) assert.ok(times[i + 10] - times[i] >= 60000);
    for (let i = 1; i < times.length; i++) assert.ok(times[i] - times[i - 1] >= 1000);
  }

  // 429 amb Retry-After en segons: pausa global i reintent
  {
    let first = true;
    const h = harness({
      script: () => {
        if (first) {
          first = false;
          return { status: 429, headers: { 'retry-after': '10' } };
        }
        return { status: 200, body: { ok: 1 } };
      }
    });
    const started = h.elapsed();
    const [a, b] = await Promise.all([get(h.client, 'a'), get(h.client, 'b')]);
    assert.deepStrictEqual([a.ok, b.ok], [1, 1]);
    assert.strictEqual(h.calls.length, 3);
    assert.ok(h.calls[1].t - h.calls[0].t >= 10000, "cap petició durant la pausa (inclosa l'altra cançó)");
    assert.ok(h.calls[2].t - h.calls[1].t >= 300);
    assert.strictEqual(started, 0);
  }

  // Jitter fins al 30 %
  {
    let first = true;
    const h = harness({
      random: () => 1,
      script: () => {
        if (first) {
          first = false;
          return { status: 429, headers: { 'retry-after': '10' } };
        }
        return { status: 200, body: {} };
      }
    });
    await get(h.client, 'a');
    assert.ok(h.calls[1].t - h.calls[0].t >= 13000, 'jitter +30 %');
  }

  // Retry-After com a data HTTP i sense capçalera (30 s)
  {
    let first = true;
    const h = harness({
      script: () => {
        if (first) {
          first = false;
          return { status: 429, headers: { 'retry-after': new Date(BASE + 7000).toUTCString() } };
        }
        return { status: 200, body: {} };
      }
    });
    await get(h.client, 'a');
    assert.ok(h.calls[1].t >= 7000 && h.calls[1].t < 9000, 'data HTTP');
  }
  {
    let first = true;
    const h = harness({
      script: () => {
        if (first) {
          first = false;
          return { status: 429 };
        }
        return { status: 200, body: {} };
      }
    });
    await get(h.client, 'a');
    assert.ok(h.calls[1].t >= 30000, '30 s per defecte');
  }

  // Reintents esgotats (interactive): 3 intents i RateLimitedError, sense més peticions
  {
    const h = harness({ script: () => ({ status: 429, headers: { 'retry-after': '1' } }) });
    await assert.rejects(
      () => get(h.client, 'a'),
      error => error instanceof RateLimitedError && error.retryAfterMs > 0
    );
    assert.strictEqual(h.calls.length, 3);
  }

  // Precàrrega (background): no espera ni reintenta; tot el que arriba durant la pausa es rebutja sense fetch
  {
    const h = harness({ script: () => ({ status: 429, headers: { 'retry-after': '20' } }) });
    await assert.rejects(
      () => get(h.client, 'a', 'background'),
      error => error.rateLimited && error.retryAfterMs >= 19000
    );
    assert.strictEqual(h.calls.length, 1);
    await assert.rejects(
      () => get(h.client, 'b', 'background'),
      error => error.rateLimited
    );
    assert.strictEqual(h.calls.length, 1, 'cap petició mentre dura la pausa');
    assert.ok(h.client.pausedForMs() > 0);
  }

  // Prioritat: l'extracció s'avança a la precàrrega pendent
  {
    const h = harness();
    const background = [0, 1, 2, 3].map(i => get(h.client, `bg${i}`, 'background'));
    const interactive = get(h.client, 'ara', 'interactive');
    await Promise.all([...background, interactive]);
    const order = h.calls.map(call => call.url.searchParams.get('track_name'));
    assert.strictEqual(order[0], 'bg0');
    assert.strictEqual(order[1], 'ara', `ordre: ${order}`);
  }

  // 404 és null i un altre error HTTP és una excepció normal
  {
    const h = harness({ script: n => (n === 1 ? { status: 404 } : { status: 500 }) });
    assert.strictEqual(await get(h.client, 'a'), null);
    await assert.rejects(() => get(h.client, 'b'), /LRCLIB ha respost 500/);
  }

  // User-Agent: nom i versió; contacte només si està configurat
  {
    const plain = harness();
    await get(plain.client, 'a');
    assert.match(plain.calls[0].ua, /^BingoMusical\/\d+\.\d+\.\d+$/);
    const withContact = harness({ env: { LRCLIB_CONTACT: 'https://exemple.org/bingo' } });
    await get(withContact.client, 'a');
    assert.match(withContact.calls[0].ua, /^BingoMusical\/\d+\.\d+\.\d+ \(https:\/\/exemple\.org\/bingo\)$/);
    assert.ok(!userAgent({}).includes('('));
  }

  console.log('LRCLIB client test OK · ritme, 429, reintents, prioritats i User-Agent');
})().catch(error => {
  console.error('LRCLIB client test ERROR:', error);
  process.exit(1);
});
