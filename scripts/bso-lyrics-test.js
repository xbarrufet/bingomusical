// Cerca de la lletra d'una BSO nova: es desa amb la clau de Spotify i mai fa fallar el desat.
require('./helpers/only-mode')('local');
process.env.BINGO_MODE = 'local';
process.env.NODE_ENV = 'test';
for (const key of ['SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY'])
  process.env[key] = '';

const assert = require('assert');
const { cacheBsoLyrics } = require('../server/lyrics/bso-lyrics');

(async () => {
  const track = { title: 'El Tango De Roxanne - From "Moulin Rouge" Soundtrack', artist: 'Ewan McGregor', durationMs: 284000 };
  const seen = [];
  const found = await cacheBsoLyrics('abc123', 'org', {
    getTrack: async () => track,
    ensure: async (song, options) => {
      seen.push({ song, options });
      return { status: 'found' };
    }
  });
  assert.strictEqual(found, 'found');
  assert.strictEqual(seen[0].song.spotifyId, 'abc123', 'es desa amb la clau de Spotify');
  assert.strictEqual(seen[0].song.artist, 'Ewan McGregor');
  assert.strictEqual(seen[0].options.looseArtist, true);

  assert.strictEqual(
    await cacheBsoLyrics('abc123', 'org', { getTrack: async () => track, ensure: async () => ({ status: 'not_found' }) }),
    'not_found'
  );
  assert.strictEqual(
    await cacheBsoLyrics('abc123', 'org', { getTrack: async () => track, ensure: async () => ({ status: 'error' }) }),
    null,
    'LRCLIB falla'
  );
  assert.strictEqual(
    await cacheBsoLyrics('abc123', 'org', { getTrack: async () => null, ensure: async () => assert.fail('no s’hauria de cridar') }),
    null,
    'cançó inexistent'
  );
  assert.strictEqual(
    await cacheBsoLyrics('abc123', 'org', {
      getTrack: async () => {
        throw new Error('Spotify caigut');
      }
    }),
    null,
    'no llança'
  );
  console.log('BSO lyrics test OK');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
