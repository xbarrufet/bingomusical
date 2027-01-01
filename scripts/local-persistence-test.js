// Mode local: l'estat sobreviu a un reinici del servidor (fitxer SQLite temporal, dues arrencades del mateix procés fill).
const { spawn, spawnSync } = require('child_process');
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const onlyMode = require('./helpers/only-mode');
onlyMode('local');

const root = path.join(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bingo-persist-'));
const env = { ...process.env, BINGO_MODE: 'local', BINGO_SQLITE_PATH: path.join(dir, 'bingo.sqlite'), NODE_ENV: 'test', SUPABASE_URL: '' };

// Fase de repositoris (lletres, partida acabada, Karaoke antic) a processos separats = reinici real.
const run = code => {
  const result = spawnSync(process.execPath, ['-e', code], { cwd: root, env, encoding: 'utf8' });
  assert.strictEqual(result.status, 0, result.stderr || result.stdout);
  return result.stdout.trim();
};

// Fase HTTP: dues arrencades del servidor sobre el mateix fitxer.
const call = async (base, url, body, method = body ? 'POST' : 'GET', headers = {}) => {
  const response = await fetch(`${base}${url}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await response.text();
  return { status: response.status, data: text ? JSON.parse(text) : {} };
};
const startServer = port =>
  new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['server.js'], {
      cwd: root,
      env: { ...env, PORT: String(port), BINGO_TEST_AUTH_BYPASS: '1' },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    const timer = setTimeout(() => reject(new Error('El servidor no ha arrencat')), 8000);
    child.stdout.on('data', chunk => {
      if (chunk.toString().includes('Bingo Musical disponible')) {
        clearTimeout(timer);
        resolve(child);
      }
    });
    child.on('exit', code => code && reject(new Error(`El servidor ha acabat amb codi ${code}`)));
  });
const stop = child => new Promise(resolve => (child.once('exit', resolve), child.kill('SIGTERM')));

(async () => {
  let server;
  try {
    // 1) Partida, jugador i TV vinculada via HTTP
    server = await startServer(3151);
    let base = 'http://127.0.0.1:3151';
    const playlist = (await call(base, '/api/playlists')).data.find(item => item.songCount >= 25);
    const game = (
      await call(base, '/api/games', { playlistId: playlist.id, players: ['Prova'], cardFields: ['number', 'title', 'artist'] })
    ).data;
    const joined = (await call(base, `/api/games/${game.id}/join`, { playerId: 'p1' })).data;
    const tv = (await call(base, '/api/tv/sessions', {})).data;
    const paired = await call(base, `/api/games/${game.id}/tv/pair`, { code: tv.code });
    assert.strictEqual(paired.status, 200);
    await stop(server);

    server = await startServer(3152);
    base = 'http://127.0.0.1:3152';
    const view = await call(base, `/api/games/${game.id}`, null, 'GET');
    assert.strictEqual(view.status, 200, 'la partida existeix després del reinici');
    assert.strictEqual(view.data.players.length, 1);
    const card = await call(base, `/api/games/${game.id}/mark`, {
      playerId: joined.player.id,
      joinToken: joined.joinToken,
      cellId: joined.card.cells.find(cell => !cell.empty).id,
      marked: true
    });
    assert.strictEqual(card.status, 200, 'el token del jugador continua sent vàlid');
    const status = await call(base, `/api/tv/sessions/${tv.sessionId}`, null, 'GET', { 'X-TV-Secret': tv.secret });
    assert.strictEqual(status.data.status, 'paired', 'la TV continua vinculada');
    assert.strictEqual(status.data.gameId, game.id);
    await stop(server);
    server = null;

    // 2) Lletres i purga a nivell de repositori (partida acabada i sessions de Karaoke d'una versió anterior)
    run(`
      const { saveGame, writeLyricsCache } = require('./server/db/repositories');
      (async () => {
        await saveGame({ id: 'KARA01', hostId: 'h', gameType: 'karaoke', status: 'playing', players: [], drawn: [], createdAt: Date.now() });
        await saveGame({ id: 'LIVE01', hostId: 'h', gameType: 'bingo', status: 'playing', players: [], drawn: [], createdAt: Date.now() });
        await saveGame({ id: 'DONE01', hostId: 'h', gameType: 'bingo', status: 'finished', players: [], drawn: [], createdAt: Date.now() });
        await writeLyricsCache('k1', { status: 'found', syncedLrc: null, plain: 'lletra' });
      })();
    `);
    const read = JSON.parse(
      run(`
      const { findGame, readLyricsCache } = require('./server/db/repositories');
      (async () => {
        const lyrics = await readLyricsCache(['k1']);
        console.log(JSON.stringify({ karaoke: Boolean(await findGame('KARA01')), live: Boolean(await findGame('LIVE01')), done: Boolean(await findGame('DONE01')), lyrics: lyrics.get('k1')?.plain }));
      })();
    `)
    );
    assert.deepStrictEqual(
      read,
      { karaoke: false, live: true, done: false, lyrics: 'lletra' },
      'les lletres i la partida en curs persisteixen; es purguen la partida acabada i la sessió de Karaoke antiga'
    );

    console.log(
      'Simple persistence test OK · partida, jugador, TV i lletres sobreviuen al reinici; es purguen les partides acabades i les de Karaoke'
    );
  } finally {
    if (server) await stop(server);
    fs.rmSync(dir, { recursive: true, force: true });
  }
})().catch(error => {
  console.error('Simple persistence test ERROR:', error);
  process.exit(1);
});
