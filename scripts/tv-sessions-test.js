// Prova unitària de les sessions de Smart TV: codi, secret, vinculació i caducitat (sense Supabase).
process.env.NODE_ENV = 'test';
for (const key of ['SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY'])
  process.env[key] = '';

const assert = require('assert');
const crypto = require('crypto');
const { tvSessions } = require('../server/state');
const { CODE_ALPHABET, CODE_LENGTH, createTvSession, getTvSession, pairTvSession, deleteTvSession } = require('../server/db/tv-sessions');

async function main() {
  assert.ok(!/[01OIL]/.test(CODE_ALPHABET), 'L’alfabet no ha de contenir 0 O 1 I L');

  const codes = new Set();
  for (let index = 0; index < 200; index++) {
    const session = await createTvSession();
    assert.strictEqual(session.code.length, CODE_LENGTH);
    assert.ok(
      [...session.code].every(char => CODE_ALPHABET.includes(char)),
      `codi fora de l’alfabet: ${session.code}`
    );
    assert.ok(!codes.has(session.code), 'els codis vigents són únics');
    codes.add(session.code);
  }
  tvSessions.clear();

  const created = await createTvSession();
  assert.strictEqual(created.secret.length, 64);
  const stored = tvSessions.get(created.id);
  assert.strictEqual(stored.secretHash, crypto.createHash('sha256').update(created.secret).digest('hex'));
  assert.ok(!JSON.stringify([...tvSessions.values()]).includes(created.secret), 'el secret no es persisteix en clar');

  assert.ok(await getTvSession(created.id, created.secret));
  assert.strictEqual(await getTvSession(created.id, 'incorrecte'), null);
  assert.strictEqual(await getTvSession('inexistent', created.secret), null);
  assert.strictEqual((await getTvSession(created.id, created.secret)).gameId, null);

  assert.strictEqual(await pairTvSession('ZZZZZZ', 'ABC123'), null, 'codi inexistent');
  const paired = await pairTvSession(` ${created.code.toLowerCase()} `, 'ABC123');
  assert.strictEqual(paired.gameId, 'ABC123', 'el codi no distingeix majúscules ni espais');
  assert.strictEqual(await pairTvSession(created.code, 'ABC123'), null, 'un codi ja vinculat no es pot reutilitzar');
  const after = await getTvSession(created.id, created.secret);
  assert.strictEqual(after.gameId, 'ABC123');
  assert.strictEqual(after.code, null);
  assert.strictEqual(after.expiresAt, null);

  const stale = await createTvSession();
  tvSessions.get(stale.id).expiresAt = new Date(Date.now() - 1000).toISOString();
  assert.strictEqual(await pairTvSession(stale.code, 'ABC123'), null, 'un codi caducat no es pot vincular');
  assert.strictEqual(tvSessions.has(stale.id), false, 'la sessió caducada s’esborra');

  const stale2 = await createTvSession();
  tvSessions.get(stale2.id).expiresAt = new Date(Date.now() - 1000).toISOString();
  assert.strictEqual(await getTvSession(stale2.id, stale2.secret), null);
  assert.strictEqual(tvSessions.has(stale2.id), false);

  await deleteTvSession(created.id);
  assert.strictEqual(await getTvSession(created.id, created.secret), null);
  console.log('Tests de sessions de TV correctes');
}
main().catch(error => {
  console.error(error);
  process.exit(1);
});
