// La sincronització del rellotge de la lletra també funciona a Hitster (el mode de lletra ja no és `off`).
require('./helpers/only-mode')('local');
process.env.BINGO_MODE = 'local';
process.env.NODE_ENV = 'test';
for (const key of ['SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY'])
  process.env[key] = '';

const assert = require('assert');
const spotify = require('../server/services/spotify-service');
let calls = 0;
spotify.spotifyPlaybackProgress = async () => {
  calls++;
  return { isPlaying: true, uri: 'spotify:track:a', progressMs: 3000 };
};
const { syncPlayback } = require('../server/services/game-support');

const game = (id, gameType) => ({
  id,
  gameType,
  hostId: 'host',
  status: 'playing',
  paused: false,
  config: {},
  playback: { startedAt: Date.now() - 20000, pausedAt: null, pausedMs: 0, offsetMs: 0 },
  rounds: [{ number: 1, song: { title: 'A', artist: 'X', uri: 'spotify:track:a' }, status: 'answering' }]
});

(async () => {
  for (const gameType of ['hitster-hits', 'hitster-bso']) {
    const hitster = game(`SYNC-${gameType}`, gameType);
    const before = calls;
    await syncPlayback(hitster);
    assert.strictEqual(calls, before + 1, `${gameType}: es consulta la posició de Spotify`);
    const elapsed = Date.now() - hitster.playback.startedAt - hitster.playback.pausedMs;
    assert.ok(Math.abs(elapsed - 3000) < 1000, `${gameType}: el rellotge es corregeix amb la posició real`);
  }
  console.log('Hitster lyrics sync test OK');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
