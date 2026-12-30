require('./helpers/only-mode')('supabase');
process.env.BINGO_MODE = 'supabase'; // aquest test cobreix el mode supabase
const assert = require('assert');
const secrets = '../server/spotify/secrets';

function load() {
  delete require.cache[require.resolve(secrets)];
  return require(secrets);
}
function throwsMissing(fn, name) {
  assert.throws(fn, error => error.message.includes(name), `ha de fallar demanant ${name}`);
}

process.env.SPOTIFY_TOKEN_ENCRYPTION_KEY = 'clau-de-xifratge-de-prova';
process.env.SPOTIFY_STATE_SECRET = 'clau-del-state-de-prova';
let { encrypt, decrypt, signState, verifyState } = load();

// Ronda completa del secret
const encrypted = encrypt('el-meu-client-secret');
assert.ok(encrypted.startsWith('v1.') && !encrypted.includes('el-meu-client-secret'));
assert.strictEqual(decrypt(encrypted), 'el-meu-client-secret');
assert.notStrictEqual(encrypt('x'), encrypt('x'), 'cada xifratge usa un IV nou');

// Manipulació rebutjada
const parts = encrypted.split('.');
const tampered = [parts[0], parts[1], parts[2], Buffer.from('altres-dades').toString('base64url')].join('.');
assert.throws(() => decrypt(tampered));
assert.throws(() => decrypt('v2.a.b.c'));
assert.throws(() => decrypt(''));

// Una altra clau no desxifra
process.env.SPOTIFY_TOKEN_ENCRYPTION_KEY = 'una-altra-clau';
assert.throws(() => decrypt(encrypted));
process.env.SPOTIFY_TOKEN_ENCRYPTION_KEY = 'clau-de-xifratge-de-prova';

// State: signatura i claus separades
const state = signState({ organizerId: 'org-1', returnTo: '/' });
assert.strictEqual(verifyState(state).organizerId, 'org-1');
assert.throws(() => verifyState(`${state.split('.')[0]}.firma-falsa`));
process.env.SPOTIFY_STATE_SECRET = 'clau-diferent';
assert.throws(() => verifyState(state), /invàlid/, 'un state signat amb una clau no es valida amb una altra');
process.env.SPOTIFY_STATE_SECRET = 'clau-del-state-de-prova';
process.env.SPOTIFY_TOKEN_ENCRYPTION_KEY = 'clau-de-xifratge-de-prova';
assert.strictEqual(verifyState(state).organizerId, 'org-1');
const encoded = state.split('.')[0];
const expired = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(encoded, 'base64url')), exp: Date.now() - 1 })).toString(
  'base64url'
);
assert.throws(() => verifyState(`${expired}.${state.split('.')[1]}`));

// Sense claus: cap fallback
delete process.env.SPOTIFY_TOKEN_ENCRYPTION_KEY;
delete process.env.SPOTIFY_STATE_SECRET;
process.env.SUPABASE_SECRET_KEY = 'no-s-ha-de-fer-servir';
process.env.SPOTIFY_CLIENT_SECRET = 'no-s-ha-de-fer-servir';
({ encrypt, decrypt, signState, verifyState } = load());
throwsMissing(() => encrypt('x'), 'SPOTIFY_TOKEN_ENCRYPTION_KEY');
throwsMissing(() => decrypt(encrypted), 'SPOTIFY_TOKEN_ENCRYPTION_KEY');
throwsMissing(() => signState({ organizerId: 'a' }), 'SPOTIFY_STATE_SECRET');
throwsMissing(() => verifyState(state), 'SPOTIFY_STATE_SECRET');

console.log('Spotify secrets test OK · xifratge, state i absència de fallbacks');
