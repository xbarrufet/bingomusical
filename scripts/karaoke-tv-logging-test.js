// Esdeveniments de Karaoke i TV als logs. Spotify i les lletres són simulats; l'estat va a memòria.
process.env.NODE_ENV = 'test';
process.env.BINGO_TEST_AUTH_BYPASS = '1';
for (const key of ['SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY'])
  process.env[key] = '';

const http = require('http');
const assert = require('assert');
const { captureLogs } = require('./helpers/log-capture');

const spotify = require('../server/spotify/client');
const track = n => ({
  id: `TRACK${String(n).padStart(8, '0')}`,
  uri: `spotify:track:TRACK${String(n).padStart(8, '0')}`,
  title: `Cançó ${n}`,
  artist: 'Artista',
  durationMs: 200000,
  image: null,
  year: '2000'
});
const TRACKS = new Map([1, 2, 3].map(n => [track(n).id, track(n)]));
let failPlay = false;
spotify.getSpotifyTrack = async id => TRACKS.get(id) || null;
spotify.playSpotifySong = async (game, song) => {
  if (failPlay) throw new Error('No hi ha cap dispositiu Spotify actiu');
  return { uri: song.uri, durationMs: song.durationMs, image: null, year: song.year };
};
spotify.pauseSpotify = async () => {};
spotify.resumeSpotify = async () => {};

const { handleHttpRequest } = require('../server/http');
const { lyricsMemoryCache } = require('../server/db/repositories');
const { lyricsKey } = require('../server/lyrics/lyrics');
for (const item of TRACKS.values()) {
  const key = lyricsKey(item);
  lyricsMemoryCache.set(key, { key, status: 'found', syncedLrc: '[00:01.00] Hola', plain: 'Hola', fetchedAt: new Date().toISOString() });
}

const server = http.createServer(handleHttpRequest);
async function call(base, path, body, method = 'POST', headers = {}) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: method === 'GET' ? undefined : JSON.stringify(body || {})
  });
  const raw = await response.text();
  return { status: response.status, data: raw ? JSON.parse(raw) : {} };
}
const tvHeaders = tv => ({ 'X-TV-Session': tv.sessionId, 'X-TV-Secret': tv.secret });

async function main() {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const capture = captureLogs();
  const events = name => capture.events(name);
  try {
    const game = (await call(base, '/api/games', { gameType: 'karaoke' })).data;
    const g = path => `/api/games/${game.id}${path}`;
    const anna = (await call(base, g('/join'), { name: 'Anna' })).data;
    const as = player => ({ playerId: player.player.id, joinToken: player.joinToken });

    // Cançó demanada per una jugadora i per l'organitzador; cancel·lació
    assert.strictEqual((await call(base, g('/karaoke/request'), { ...as(anna), trackId: TRACKS.keys().next().value })).status, 200);
    const [requested] = events('karaoke.requested');
    assert.strictEqual(requested.gameId, game.id);
    assert.strictEqual(requested.playerId, anna.player.id);
    assert.strictEqual(requested.playerName, 'Anna');
    assert.strictEqual(requested.title, 'Cançó 1');
    assert.ok(!capture.text().includes(anna.joinToken), 'el joinToken no ha d’aparèixer als logs');
    const queued = (await call(base, g(''), null, 'GET')).data;
    const requestId = (queued.karaoke?.queue || queued.karaokeQueue || [])[0]?.id;
    assert.ok(requestId, 'la cua ha de tenir la petició');
    assert.strictEqual((await call(base, g('/karaoke/cancel'), { ...as(anna), requestId })).status, 200);
    const [cancelled] = events('karaoke.cancelled');
    assert.strictEqual(cancelled.requestId, requestId);
    assert.strictEqual(cancelled.playerId, anna.player.id);

    // Reproducció fallida i reproducció correcta
    const ids = [...TRACKS.keys()];
    await call(base, g('/karaoke/request'), { trackId: ids[1] });
    failPlay = true;
    assert.notStrictEqual((await call(base, g('/karaoke/play'), {})).status, 200);
    failPlay = false;
    assert.strictEqual(events('song.play_failed')[0].level, 'warn');
    assert.strictEqual((await call(base, g('/karaoke/play'), {})).status, 200);
    const [played] = events('karaoke.played');
    assert.strictEqual(played.title, 'Cançó 2');
    assert.strictEqual(played.source, 'organizer');

    // TV: sessió, codi invàlid, vinculació, acció permesa i acció rebutjada
    const tv = (await call(base, '/api/tv/sessions')).data;
    assert.strictEqual((await call(base, g('/tv/pair'), { code: 'ZZZZZZ' })).status, 400);
    const pairFailed = events('tv.pair_failed')[0];
    assert.strictEqual(pairFailed.level, 'warn');
    assert.strictEqual(pairFailed.gameId, game.id);
    assert.ok(!capture.text().includes(tv.secret), 'el secret de la TV no ha d’aparèixer als logs');
    assert.strictEqual((await call(base, g('/tv/pair'), { code: tv.code })).status, 200);
    assert.strictEqual(events('tv.paired')[0].gameId, game.id);
    assert.ok(!capture.text().includes(tv.code), 'el codi de vinculació no ha d’aparèixer als logs');

    await call(base, g('/karaoke/request'), { trackId: ids[2] });
    assert.strictEqual((await call(base, g('/karaoke/play'), {}, 'POST', tvHeaders(tv))).status, 200);
    assert.strictEqual(events('karaoke.played').at(-1).source, 'tv');

    assert.strictEqual((await call(base, g('/close'), {}, 'POST', tvHeaders(tv))).status, 403);
    const rejected = events('tv.action_rejected')[0];
    assert.strictEqual(rejected.level, 'warn');
    assert.strictEqual(rejected.action, 'close');
    assert.strictEqual(rejected.reason, 'action_not_allowed');

    const other = (await call(base, '/api/games', { gameType: 'karaoke' })).data;
    assert.strictEqual((await call(base, `/api/games/${other.id}/karaoke/play`, {}, 'POST', tvHeaders(tv))).status, 403);
    const notPaired = events('tv.action_rejected').at(-1);
    assert.strictEqual(notPaired.gameId, other.id);
    assert.strictEqual(notPaired.reason, 'not_paired');
    assert.ok(!capture.text().includes(tv.secret), 'el secret de la TV no ha d’aparèixer als logs');
    console.log('Karaoke/TV logging test OK · demanada, cancel·lada, reproduïda, vinculació i accions de TV rebutjades');
  } finally {
    capture.restore();
    server.close();
    server.closeAllConnections?.();
  }
}

main().then(
  () => process.exit(0),
  error => {
    console.error(`Karaoke/TV logging test ERROR: ${error.stack}`);
    process.exit(1);
  }
);
