// Mode en memòria: no toca la base de dades de Supabase configurada a config.env.
process.env.NODE_ENV = 'test'; // logger en silenci
for (const key of ['SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY']) process.env[key] = '';
const assert = require('assert');
const http = require('http');
const { spawn } = require('child_process');

const mockPort = 3112;
const appPort = 3113;
process.env.LRCLIB_BASE_URL = `http://127.0.0.1:${mockPort}`;
// El limitador de ritme té tests propis (lrclib-client-test.js); aquí es deixa gairebé sense espera.
process.env.LRCLIB_MIN_INTERVAL_MS = '1';
process.env.LRCLIB_MAX_PER_MINUTE = '1000000';

const { getGame } = require('../server/games-catalog');
const lyrics = require('../server/lyrics/lyrics');
const playback = require('../server/lyrics/playback');

const LRC = '[ar:Artista]\n[00:01.00] Primer vers\n[00:05.50] Segon vers\n[01:00.00] Tercer vers';
let lrclibCalls = [];
let failing = false;
let limiting = false;
const mock = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  lrclibCalls.push(url.pathname + url.search);
  const reply = (status, data) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(data));
  };
  if (limiting) {
    res.writeHead(429, { 'Content-Type': 'application/json', 'Retry-After': '1' });
    return res.end('{}');
  }
  if (failing) return reply(500, {});
  const title = url.searchParams.get('track_name') || '';
  if (/^(inexistent|nolyrics)/i.test(title))
    return reply(url.pathname === '/api/get' ? 404 : 200, url.pathname === '/api/get' ? { statusCode: 404 } : []);
  if (/^instrumental/i.test(title))
    return reply(200, url.pathname === '/api/get' ? { instrumental: true, duration: 100 } : [{ instrumental: true, duration: 100 }]);
  const item = { trackName: title, duration: 200, instrumental: false, syncedLyrics: LRC, plainLyrics: 'Primer vers\nSegon vers' };
  reply(200, url.pathname === '/api/get' ? item : [item]);
});

async function unit() {
  // Format LRC
  const lines = lyrics.parseLrc(LRC);
  assert.deepStrictEqual(
    lines.map(line => line.timeMs),
    [1000, 5500, 60000]
  );
  assert.strictEqual(lines[1].text, 'Segon vers');
  assert.strictEqual(lyrics.parseLrc('[00:01.5][00:03] Cor').length, 2);
  assert.strictEqual(lyrics.parseLrc('sense timestamps').length, 0);
  assert.strictEqual(lyrics.activeLineIndex(lines, 0), -1);
  assert.strictEqual(lyrics.activeLineIndex(lines, 1000), 0);
  assert.strictEqual(lyrics.activeLineIndex(lines, 5499), 0);
  assert.strictEqual(lyrics.activeLineIndex(lines, 5500), 1);
  assert.strictEqual(lyrics.activeLineIndex(lines, 999999), 2);
  assert.strictEqual(
    lyrics.lyricsKey({ artist: 'Queen', title: 'Bohemian Rhapsody - Remastered 2011' }),
    lyrics.lyricsKey({ artist: 'QUEEN', title: 'Bohemian Rhapsody' })
  );

  // Client LRCLIB i cache
  lrclibCalls = [];
  const song = { title: 'Cançó A', artist: 'Artista', durationMs: 200000 };
  const first = await lyrics.ensureLyrics(song);
  assert.strictEqual(first.status, 'found');
  assert.strictEqual(first.fromCache, false);
  assert.ok(first.syncedLrc);
  assert.ok(lrclibCalls[0].startsWith('/api/get?') && lrclibCalls[0].includes('duration=200'));
  const calls = lrclibCalls.length;
  const second = await lyrics.ensureLyrics(song);
  assert.strictEqual(second.fromCache, true);
  assert.strictEqual(lrclibCalls.length, calls, 'la segona crida no ha de consultar LRCLIB');
  const plainOnly = await lyrics.fetchLrclib(
    { title: 'Només text', artist: 'X' },
    {
      fetchImpl: async () => ({
        status: 200,
        ok: true,
        json: async () => [{ duration: 100, instrumental: false, plainLyrics: 'text pla' }]
      })
    }
  );
  assert.strictEqual(plainOnly.status, 'found');
  assert.strictEqual(plainOnly.syncedLrc, null);
  assert.strictEqual(plainOnly.plain, 'text pla');
  const missing = await lyrics.ensureLyrics({ title: 'Inexistent', artist: 'Z' });
  assert.strictEqual(missing.status, 'not_found');
  const before = lrclibCalls.length;
  assert.strictEqual((await lyrics.ensureLyrics({ title: 'Inexistent', artist: 'Z' })).fromCache, true);
  assert.strictEqual(lrclibCalls.length, before, 'cache negatiu');
  assert.strictEqual((await lyrics.ensureLyrics({ title: 'Instrumental 1', artist: 'Z' })).status, 'not_found');
  failing = true;
  const failed = await lyrics.ensureLyrics({ title: 'Cançó que falla', artist: 'Z' });
  assert.strictEqual(failed.status, 'error');
  failing = false;
  assert.strictEqual(
    (await lyrics.ensureLyrics({ title: 'Cançó que falla', artist: 'Z' })).status,
    'found',
    'un error no es guarda a la cache'
  );

  // Repositori: font del registre i esborrat (la clau de Spotify no caduca)
  const repo = require('../server/db/repositories');
  const manualKey = lyrics.spotifyLyricsKey('MANUALTRACK01');
  await repo.writeLyricsCache(manualKey, { status: 'not_found', syncedLrc: null, plain: null }, { source: 'manual' });
  assert.strictEqual((await repo.readLyricsCache([manualKey])).get(manualKey).source, 'manual');
  await repo.deleteLyricsCache(manualKey);
  assert.strictEqual((await repo.readLyricsCache([manualKey])).size, 0, 'esborrat');

  // Configuració del mode de lletra
  const bingo = getGame('bingo');
  assert.strictEqual(bingo.normalizeConfig({}).lyrics, 'after-reveal');
  assert.strictEqual(bingo.normalizeConfig({ lyrics: 'always' }).lyrics, 'always');
  assert.deepStrictEqual(
    bingo.validate(bingo.normalizeConfig({ lyrics: 'xxx' })).map(error => error.field),
    ['lyrics']
  );
  assert.deepStrictEqual(bingo.validate(bingo.normalizeConfig({ lyrics: 'off' })), []);
  assert.strictEqual(lyrics.lyricsMode({ gameType: 'bingo', config: { rows: 3 } }), 'after-reveal', 'partida antiga sense el camp');
  for (const gameType of ['hitster-hits', 'hitster-bso']) {
    assert.strictEqual(
      lyrics.lyricsMode({ gameType, config: { lyrics: 'always' } }),
      'after-reveal',
      `${gameType}: mode fix, sense llegir config.lyrics`
    );
    assert.strictEqual(lyrics.lyricsMode({ gameType, config: { lyrics: 'off' } }), 'after-reveal');
    const normalized = getGame(gameType).normalizeConfig({ lyrics: 'always' });
    assert.strictEqual('lyrics' in normalized, false, `${gameType}: la configuració no desa lyrics`);
  }
  assert.strictEqual(lyrics.lyricsMode({ gameType: 'discovery', config: { lyrics: 'always' } }), 'always');

  // Visibilitat segons el mode
  const rounds = revealed => [
    { number: 1, song: { title: 'Cançó A', artist: 'Artista', durationMs: 200000 }, status: revealed ? 'revealed' : 'answering' }
  ];
  const game = (mode, revealed) => ({
    gameType: 'bingo',
    config: { lyrics: mode },
    status: 'playing',
    rounds: rounds(revealed),
    playback: { offsetMs: 500 }
  });
  assert.strictEqual((await lyrics.lyricsPayload(game('after-reveal', false))).available, false);
  const afterReveal = await lyrics.lyricsPayload(game('after-reveal', true));
  assert.strictEqual(afterReveal.available, true);
  assert.strictEqual(afterReveal.synced, true);
  assert.strictEqual(afterReveal.lines.length, 3);
  assert.strictEqual(afterReveal.offsetMs, 500);
  const confirmed = game('after-reveal', true);
  confirmed.rounds[0].status = 'confirmed';
  assert.strictEqual((await lyrics.lyricsPayload(confirmed)).available, true, 'una ronda confirmada també compta com a revelada');
  assert.strictEqual((await lyrics.lyricsPayload(game('always', false))).available, true);
  assert.strictEqual((await lyrics.lyricsPayload(game('off', true))).available, false);
  assert.strictEqual(
    (
      await lyrics.lyricsPayload({
        ...game('always', false),
        rounds: [{ number: 1, song: { title: 'Inexistent', artist: 'Z' }, status: 'answering' }]
      })
    ).available,
    false
  );
  assert.strictEqual((await lyrics.lyricsPayload({ ...game('always', false), rounds: [] })).available, false);

  // Títols de bandes sonores de Spotify: «- From "Pel·lícula" Soundtrack» i «(From "...")» no formen part del títol de la cançó
  assert.strictEqual(lyrics.cleanTitle('El Tango De Roxanne - From "Moulin Rouge" Soundtrack'), 'El Tango De Roxanne');
  assert.strictEqual(lyrics.cleanTitle('Let It Go (From "Frozen")'), 'Let It Go');
  assert.strictEqual(lyrics.cleanTitle('Fromage'), 'Fromage', 'només es treu «from» com a paraula sencera després del guió');
  assert.strictEqual(lyrics.cleanTitle('Yesterday - Remastered 2009'), 'Yesterday');

  // Les sense lletra caduquen als 7 dies, excepte les amb clau de Spotify, que no caduquen mai
  const { freshLyrics } = require('../server/db/repositories-common');
  const longAgo = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString();
  assert.ok(freshLyrics({ key: 'spotify:abc', status: 'not_found', fetchedAt: longAgo }), 'clau de Spotify: sense lletra no caduca');
  assert.ok(freshLyrics({ key: 'a|b', status: 'found', fetchedAt: longAgo }), 'una lletra trobada no caduca');
  assert.ok(!freshLyrics({ key: 'a|b', status: 'not_found', fetchedAt: longAgo }), 'sense clau de Spotify: sense lletra caduca');
  assert.ok(freshLyrics({ key: 'a|b', status: 'not_found', fetchedAt: new Date().toISOString() }));

  // Hitster: només després de revelar la ronda, i cada ronda nova torna a començar sense lletra
  const hitsterGame = (gameType, status) => ({
    gameType,
    config: {},
    status: 'playing',
    rounds: [
      { number: 1, song: { title: 'Cançó A', artist: 'Artista', durationMs: 200000 }, status, extra: { hitster: { color: 'green' } } }
    ],
    playback: { offsetMs: 0 }
  });
  for (const gameType of ['hitster-hits', 'hitster-bso']) {
    assert.strictEqual((await lyrics.lyricsPayload(hitsterGame(gameType, 'answering'))).available, false, `${gameType}: sense revelar`);
    const revealedHitster = await lyrics.lyricsPayload(hitsterGame(gameType, 'revealed'));
    assert.strictEqual(revealedHitster.available, true, `${gameType}: revelada`);
    assert.strictEqual(revealedHitster.mode, 'after-reveal');
    assert.strictEqual((await lyrics.lyricsPayload(hitsterGame(gameType, 'confirmed'))).available, true, `${gameType}: confirmada`);
    const next = hitsterGame(gameType, 'revealed');
    next.rounds.push({ number: 2, song: { title: 'Cançó A', artist: 'Artista', durationMs: 200000 }, status: 'answering' });
    assert.strictEqual((await lyrics.lyricsPayload(next)).available, false, `${gameType}: ronda nova sense revelar`);
    const noLyrics = hitsterGame(gameType, 'revealed');
    noLyrics.rounds[0].song = { title: 'Inexistent', artist: 'Z' };
    assert.strictEqual((await lyrics.lyricsPayload(noLyrics)).available, false, `${gameType}: cançó sense lletra`);
  }

  // La lletra s'identifica per l'id de Spotify i una lletra precarregada no consulta LRCLIB
  const { writeLyricsCache } = require('../server/db/repositories');
  await writeLyricsCache(lyrics.spotifyLyricsKey('preloaded1'), {
    status: 'found',
    syncedLrc: '[00:01.00] Lletra precarregada',
    plain: null
  });
  const preloadedGame = gameType => ({
    gameType,
    config: {},
    status: 'playing',
    rounds: [{ number: 1, song: { spotifyId: 'preloaded1', title: 'Inexistent', artist: 'Z', durationMs: 200000 }, status: 'revealed' }],
    playback: { offsetMs: 0 }
  });
  const callsBeforePreloaded = lrclibCalls.length;
  const preloaded = await lyrics.lyricsPayload(preloadedGame('hitster-bso'));
  assert.strictEqual(preloaded.available, true, 'lletra precarregada amb clau de Spotify');
  assert.strictEqual(preloaded.lines[0].text, 'Lletra precarregada');
  assert.strictEqual(lrclibCalls.length, callsBeforePreloaded, 'no es consulta LRCLIB');
  assert.strictEqual(
    (await lyrics.lyricsPayload(preloadedGame('hitster-hits'))).available,
    true,
    'Hits també fa servir la clau de Spotify'
  );
  assert.strictEqual((await lyrics.lyricsPayload(preloadedGame('bingo'))).available, true, 'Bingo també usa la clau de Spotify');
  assert.strictEqual(lyrics.lyricsKey({ spotifyId: 'x1', artist: 'A', title: 'B' }), 'spotify:x1');

  // Rellotge de reproducció
  const clock = playback.startPlayback(null, 1000);
  assert.strictEqual(playback.elapsedMs(clock, 4000), 3000);
  playback.pausePlayback(clock, 4000);
  assert.strictEqual(playback.elapsedMs(clock, 9000), 3000, 'no avança en pausa');
  playback.resumePlayback(clock, 9000);
  assert.strictEqual(playback.elapsedMs(clock, 10000), 4000, 'continua des del mateix punt');
  assert.strictEqual(playback.setOffset(clock, 500), 500);
  assert.strictEqual(playback.elapsedMs(clock, 10000), 4500);
  assert.strictEqual(playback.setOffset(clock, 999999), playback.MAX_OFFSET_MS);
  assert.strictEqual(playback.startPlayback(null, 20000).offsetMs, 0, 'una cançó nova comença amb el decalatge a zero');
  assert.strictEqual(playback.elapsedMs(playback.startPlayback(null, 20000), 20000), 0);
  const drift = playback.startPlayback(null, 10000);
  assert.strictEqual(playback.applyProgress(drift, 5100, 15000), false, 'deriva petita: no es corregeix');
  assert.strictEqual(playback.applyProgress(drift, 3000, 15000), true);
  assert.strictEqual(playback.elapsedMs(drift, 15000), 3000);
  const paused = playback.pausePlayback(playback.startPlayback(null, 0), 100);
  assert.strictEqual(playback.applyProgress(paused, 99999, 500), false, 'en pausa no es corregeix');
}

const base = `http://127.0.0.1:${appPort}`;
async function call(path, options = {}) {
  const response = await fetch(`${base}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json' },
    body: options.body && JSON.stringify(options.body)
  });
  return { status: response.status, data: await response.json().catch(() => ({})) };
}

async function integration() {
  lyrics.memoryCache.clear();
  lrclibCalls = [];
  const server = spawn(process.execPath, ['server.js'], {
    env: {
      ...process.env,
      PORT: String(appPort),
      NODE_ENV: 'test',
      BINGO_TEST_AUTH_BYPASS: '1',
      SUPABASE_URL: '',
      SUPABASE_SECRET_KEY: '',
      SUPABASE_SERVICE_ROLE_KEY: ''
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('El servidor no ha arrencat')), 8000);
      server.stdout.on('data', chunk => {
        if (chunk.toString().includes('Bingo Musical disponible')) {
          clearTimeout(timer);
          resolve();
        }
      });
      server.on('error', reject);
    });
    const playlist = (await call('/api/playlists')).data.find(item => item.songCount >= 30);
    assert.ok(playlist, 'cal una playlist local amb 30 cançons');
    const create = body => call('/api/games', { method: 'POST', body: { playlistId: playlist.id, players: ['Prova'], ...body } });

    assert.strictEqual((await create({ config: { lyrics: 'xxx' } })).status, 400);
    const defaulted = await create({});
    assert.strictEqual(defaulted.status, 201);
    assert.strictEqual(defaulted.data.config.lyrics, 'after-reveal');
    assert.strictEqual((await call('/api/games/catalog')).data.games.find(game => game.id === 'bingo').defaults.lyrics, 'after-reveal');

    // Precàrrega per lots
    const id = defaulted.data.id;
    const total = playlist.songCount;
    // Si LRCLIB falla, el lot compta les cançons com a processades sense lletra (i no les guarda a la cache)
    failing = true;
    const failedBatch = (await call(`/api/games/${id}/lyrics/prefetch`, { method: 'POST', body: { offset: 0 } })).data;
    failing = false;
    assert.strictEqual(failedBatch.done, Math.min(3, total));
    assert.strictEqual(failedBatch.found, 0);
    assert.strictEqual(failedBatch.missing, failedBatch.done);

    // Si LRCLIB limita (429): el lot es talla sense avançar, es reporta la pausa i després es reprèn
    limiting = true;
    const limitedBatch = (await call(`/api/games/${id}/lyrics/prefetch`, { method: 'POST', body: { offset: 0 } })).data;
    limiting = false;
    assert.strictEqual(limitedBatch.rateLimited, true);
    assert.ok(limitedBatch.retryAfterMs > 0);
    assert.strictEqual(limitedBatch.done, 0);
    await new Promise(resolve => setTimeout(resolve, limitedBatch.retryAfterMs + 100));

    let offset = 0;
    let progress;
    let batches = 0;
    do {
      progress = (await call(`/api/games/${id}/lyrics/prefetch`, { method: 'POST', body: { offset } })).data;
      assert.strictEqual(progress.total, total);
      assert.ok(progress.done > offset, 'cada lot avança');
      offset = progress.done;
      batches++;
    } while (progress.done < progress.total);
    assert.ok(batches > 1, 's’ha de fer per lots');
    assert.strictEqual(progress.done, total);
    assert.strictEqual(progress.found + progress.missing, total);
    assert.strictEqual(progress.pending, 0);
    const callsAfterFirst = lrclibCalls.length;
    assert.ok(callsAfterFirst > 0);
    const again = (await call(`/api/games/${id}/lyrics/prefetch`, { method: 'POST', body: { offset: 0 } })).data;
    assert.strictEqual(again.fetched, 0, 'tot a la cache');
    assert.strictEqual(lrclibCalls.length, callsAfterFirst);

    // Mode off: no descarrega res
    const off = await create({ config: { lyrics: 'off' } });
    const before = lrclibCalls.length;
    const offProgress = (await call(`/api/games/${off.data.id}/lyrics/prefetch`, { method: 'POST', body: { offset: 0 } })).data;
    assert.strictEqual(offProgress.total, 0);
    assert.strictEqual(lrclibCalls.length, before);

    // Lletra sense cançó extreta i decalatge
    const empty = (await call(`/api/games/${id}/lyrics`)).data;
    assert.strictEqual(empty.available, false);
    assert.strictEqual(empty.mode, 'after-reveal');
    assert.strictEqual((await call(`/api/games/${id}/lyrics/offset`, { method: 'POST', body: { deltaMs: 500 } })).data.offsetMs, 500);
    assert.strictEqual((await call(`/api/games/${id}/lyrics/offset`, { method: 'POST', body: { deltaMs: -1500 } })).data.offsetMs, -1000);
    assert.strictEqual((await call(`/api/games/${id}/lyrics`)).data.offsetMs, -1000);
    assert.strictEqual((await call('/api/games/NOPE00/lyrics')).status, 404);
  } finally {
    server.kill('SIGTERM');
  }
}

mock.listen(mockPort, '127.0.0.1', async () => {
  try {
    await unit();
    console.log('Unit OK');
    await integration();
    console.log('Lyrics test OK');
  } catch (error) {
    console.error(`Lyrics test ERROR: ${error.stack || error.message}`);
    process.exitCode = 1;
  } finally {
    mock.close();
  }
});
