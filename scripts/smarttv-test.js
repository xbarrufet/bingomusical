// Prova en procés del control per Smart TV: sessió, vinculació, permisos del token i revocació en tancar la partida.
process.env.NODE_ENV = 'test';
process.env.BINGO_TEST_AUTH_BYPASS = '1';
for (const key of ['SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY'])
  process.env[key] = '';

const http = require('http');
const { startRound, currentRound } = require('../server/rounds');
const assert = require('assert');
const { handleHttpRequest } = require('../server/http');
const { games, tvSessions } = require('../server/state');

const server = http.createServer(handleHttpRequest);
async function call(base, path, body, method = 'POST', headers = {}) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body ? JSON.stringify(body) : undefined
  });
  const raw = await response.text();
  let data;
  try {
    data = raw ? JSON.parse(raw) : {};
  } catch {
    data = { raw };
  }
  return { status: response.status, data, raw };
}
const tvHeaders = tv => ({ 'X-TV-Session': tv.sessionId, 'X-TV-Secret': tv.secret });
const notAuthorizationError = status => assert.ok(status !== 401 && status !== 403, `no s'esperava ${status}`);

async function main() {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const playlist = (await call(base, '/api/playlists', null, 'GET')).data.find(item => item.songCount >= 25);
    // Descobriment: sense codi de sala, la vinculació ha de funcionar igual.
    const game = (await call(base, '/api/games', { gameType: 'discovery', playlistId: playlist.id })).data;
    const other = (await call(base, '/api/games', { gameType: 'discovery', playlistId: playlist.id })).data;
    startRound(games.get(game.id), { playlistNumber: 7, song: { title: 'a', artist: 'b' } });

    // La TV obre /smarttv i obté un codi, sense cap inici de sessió.
    const created = await call(base, '/api/tv/sessions');
    assert.strictEqual(created.status, 201);
    const tv = created.data;
    assert.ok(tv.sessionId && tv.secret && /^[A-HJ-KM-NP-Z2-9]{6}$/.test(tv.code));
    const pending = await call(base, `/api/tv/sessions/${tv.sessionId}`, null, 'GET', { 'X-TV-Secret': tv.secret });
    assert.deepStrictEqual({ status: pending.data.status, code: pending.data.code }, { status: 'pending', code: tv.code });
    assert.strictEqual(
      (await call(base, `/api/tv/sessions/${tv.sessionId}`, null, 'GET', { 'X-TV-Secret': 'incorrecte' })).data.status,
      'expired'
    );
    assert.strictEqual((await call(base, `/api/tv/sessions/${tv.sessionId}`, null, 'GET')).data.status, 'expired');

    // Sense vincular, el secret no dona cap permís.
    assert.strictEqual((await call(base, `/api/games/${game.id}/reveal`, {}, 'POST', tvHeaders(tv))).status, 403);

    // Vinculació: codi invàlid, codi de sala i codi correcte.
    for (const code of ['', 'ZZZZZZ', game.id]) {
      const response = await call(base, `/api/games/${game.id}/tv/pair`, { code });
      assert.strictEqual(response.status, 400, `codi «${code}»`);
      assert.strictEqual(response.data.code, 'tv_code_invalid');
    }
    assert.strictEqual((await call(base, `/api/games/${game.id}/tv/pair`, { code: tv.code.toLowerCase() })).status, 200);
    assert.strictEqual(
      (await call(base, `/api/games/${game.id}/tv/pair`, { code: tv.code })).status,
      400,
      'un codi ja vinculat no es reutilitza'
    );
    const paired = await call(base, `/api/tv/sessions/${tv.sessionId}`, null, 'GET', { 'X-TV-Secret': tv.secret });
    assert.deepStrictEqual({ status: paired.data.status, gameId: paired.data.gameId }, { status: 'paired', gameId: game.id });

    // Accions permeses: s'executen. pause/resume/draw necessiten Spotify, així que només comprovem que l'autorització les deixa passar.
    const reveal = await call(base, `/api/games/${game.id}/reveal`, {}, 'POST', tvHeaders(tv));
    assert.strictEqual(reveal.status, 200);
    assert.strictEqual(currentRound(games.get(game.id)).status, 'revealed');
    assert.deepStrictEqual(
      reveal.data,
      (await call(base, `/api/games/${game.id}?view=screen`, null, 'GET')).data,
      'la TV rep la vista de pantalla'
    );
    for (const action of ['pause', 'resume', 'draw'])
      notAuthorizationError((await call(base, `/api/games/${game.id}/${action}`, {}, 'POST', tvHeaders(tv))).status);

    // Sincronització de la lletra: permesa i acotada a ±10 s.
    const nudged = await call(base, `/api/games/${game.id}/lyrics/offset`, { deltaMs: 500 }, 'POST', tvHeaders(tv));
    assert.deepStrictEqual([nudged.status, nudged.data.offsetMs], [200, 500]);
    assert.strictEqual(
      (await call(base, `/api/games/${game.id}/lyrics/offset`, { deltaMs: 999999 }, 'POST', tvHeaders(tv))).data.offsetMs,
      10000
    );
    assert.strictEqual((await call(base, `/api/games/${game.id}/lyrics/offset`, { offsetMs: 0 }, 'POST', tvHeaders(tv))).data.offsetMs, 0);
    assert.strictEqual((await call(base, `/api/games/${other.id}/lyrics/offset`, { deltaMs: 500 }, 'POST', tvHeaders(tv))).status, 403);

    // L'inici ja està autoritzat per a la TV; Descobriment el rebutja per regla de domini, no per permisos.
    assert.strictEqual((await call(base, `/api/games/${game.id}/start`, {}, 'POST', tvHeaders(tv))).status, 400);

    // Accions no permeses i altres partides.
    for (const action of ['close', 'playlist', 'join', 'lyrics/prefetch', 'tv/pair']) {
      assert.strictEqual(
        (await call(base, `/api/games/${game.id}/${action}`, { code: 'ZZZZZZ' }, 'POST', tvHeaders(tv))).status,
        403,
        action
      );
    }
    assert.strictEqual(games.get(game.id).status, 'playing', 'la TV no ha pogut tancar la partida');
    assert.strictEqual((await call(base, `/api/games/${other.id}/reveal`, {}, 'POST', tvHeaders(tv))).status, 403);
    assert.strictEqual(
      (await call(base, `/api/games/${game.id}/reveal`, {}, 'POST', { ...tvHeaders(tv), 'X-TV-Secret': 'incorrecte' })).status,
      403
    );

    // Control concurrent: dues ordres alhora acaben en un estat coherent.
    const both = await Promise.all([
      call(base, `/api/games/${game.id}/reveal`, {}, 'POST', tvHeaders(tv)),
      call(base, `/api/games/${game.id}/reveal`, {})
    ]);
    assert.deepStrictEqual(
      both.map(item => item.status),
      [200, 200]
    );
    assert.strictEqual(currentRound(games.get(game.id)).status, 'revealed');

    // La vista pública i l'entrada /smarttv continuen servint-se.
    const shell = await call(base, '/smarttv', null, 'GET');
    assert.strictEqual(shell.status, 200);
    assert.ok(shell.raw.includes('<html'));
    const screen = await call(base, `/?screen=${game.id}`, null, 'GET');
    assert.strictEqual(screen.status, 200);
    assert.ok(screen.raw.includes('<html'));
    assert.strictEqual((await call(base, `/api/games/${game.id}?view=screen`, null, 'GET')).status, 200);

    // Tancament: la TV conserva la vinculació només de lectura per mostrar els resultats.
    assert.strictEqual((await call(base, `/api/games/${game.id}/close`)).data.status, 'finished');
    assert.strictEqual((await call(base, `/api/games/${game.id}/reveal`, {}, 'POST', tvHeaders(tv))).status, 409);
    const finished = await call(base, `/api/tv/sessions/${tv.sessionId}`, null, 'GET', { 'X-TV-Secret': tv.secret });
    assert.deepStrictEqual({ status: finished.data.status, gameId: finished.data.gameId }, { status: 'finished', gameId: game.id });
    assert.ok(tvSessions.has(tv.sessionId), 'la sessió continua disponible per a lectura dels resultats');
    assert.strictEqual((await call(base, `/api/games/${game.id}?view=screen`, null, 'GET', tvHeaders(tv))).data.status, 'finished');
    assert.strictEqual((await call(base, `/api/games/${other.id}/reveal`, {}, 'POST', tvHeaders(tv))).status, 403);
    const next = (await call(base, '/api/tv/sessions')).data;
    assert.ok(
      next.sessionId !== tv.sessionId && /^[A-HJ-KM-NP-Z2-9]{6}$/.test(next.code),
      'la TV pot iniciar una vinculació explícita nova'
    );
    console.log(`SmartTV test OK · partida ${game.id}`);
  } finally {
    server.close();
  }
}
main().catch(error => {
  console.error(error);
  process.exit(1);
});
