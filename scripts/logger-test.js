const assert = require('assert');
const log = require('../server/logger');

function capture(env, fn) {
  const saved = {};
  for (const key of Object.keys(env)) {
    saved[key] = process.env[key];
    if (env[key] === undefined) delete process.env[key];
    else process.env[key] = env[key];
  }
  const lines = [];
  const restore = log.setSink(line => lines.push(line));
  try {
    fn();
  } finally {
    restore();
    for (const key of Object.keys(saved)) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  }
  return lines;
}

const JSON_ENV = { NODE_ENV: 'development', LOG_FORMAT: 'json', LOG_LEVEL: undefined };

// Format JSON: una línia vàlida amb ts, level i event; els camps no poden trepitjar-los.
let lines = capture(JSON_ENV, () => log.info('game.created', { gameId: 'ABC', level: 'x', ts: 1 }));
assert.strictEqual(lines.length, 1);
let entry = JSON.parse(lines[0]);
assert.strictEqual(entry.event, 'game.created');
assert.strictEqual(entry.level, 'info');
assert.strictEqual(entry.gameId, 'ABC');
assert.ok(!Number.isNaN(Date.parse(entry.ts)));

// Format llegible
lines = capture({ ...JSON_ENV, LOG_FORMAT: 'pretty' }, () => log.info('player.joined', { playerName: 'Anna Maria', playerId: 'p1' }));
assert.ok(/INFO\s+player\.joined/.test(lines[0]), lines[0]);
assert.ok(lines[0].includes('playerName="Anna Maria"') && lines[0].includes('playerId=p1'), lines[0]);
assert.throws(() => JSON.parse(lines[0]));

// Format llegible amb errors: nom i missatge en una línia; el stack només als `error`
lines = capture({ ...JSON_ENV, LOG_FORMAT: 'pretty' }, () => {
  log.warn('w.err', { err: new Error('Falla lleu') });
  log.error('e.err', { err: new Error('Falla greu') });
});
assert.ok(lines[0].includes('err="Error: Falla lleu"') && !lines[0].includes('\n'), lines[0]);
assert.ok(lines[1].includes('err="Error: Falla greu"') && lines[1].includes('\n    at '), lines[1]);

// Format per defecte segons entorn
lines = capture({ NODE_ENV: 'production', LOG_FORMAT: undefined, LOG_LEVEL: undefined }, () => log.info('a.b'));
assert.doesNotThrow(() => JSON.parse(lines[0]));
lines = capture({ NODE_ENV: 'development', VERCEL: undefined, LOG_FORMAT: undefined, LOG_LEVEL: undefined }, () => log.info('a.b'));
assert.throws(() => JSON.parse(lines[0]));

// Nivells
const emitAll = () => {
  log.debug('d');
  log.info('i');
  log.warn('w');
  log.error('e');
};
const levels = env => capture({ ...JSON_ENV, ...env }, emitAll).map(line => JSON.parse(line).level);
assert.deepStrictEqual(levels({}), ['info', 'warn', 'error']);
assert.deepStrictEqual(levels({ LOG_LEVEL: 'debug' }), ['debug', 'info', 'warn', 'error']);
assert.deepStrictEqual(levels({ LOG_LEVEL: 'warn' }), ['warn', 'error']);
assert.deepStrictEqual(levels({ LOG_LEVEL: 'silent' }), []);
assert.deepStrictEqual(levels({ LOG_LEVEL: 'bogus' }), ['info', 'warn', 'error']);
assert.deepStrictEqual(levels({ NODE_ENV: 'test' }), [], 'en test el nivell per defecte és silent');
assert.deepStrictEqual(levels({ NODE_ENV: 'test', LOG_LEVEL: 'error' }), ['error']);

// Child: camps base
lines = capture(JSON_ENV, () => log.child({ gameId: 'G1', gameType: 'bingo' }).info('game.started', { players: 3 }));
entry = JSON.parse(lines[0]);
assert.strictEqual(entry.gameId, 'G1');
assert.strictEqual(entry.gameType, 'bingo');
assert.strictEqual(entry.players, 3);

// Redacció: primer nivell, imbricat, arrays, errors i text lliure
const SECRETS = [
  'pw-secret-1',
  'join-token-2',
  'spotify-access-3',
  'spotify-refresh-4',
  'Bearer-value-5',
  'tv-secret-6',
  'api-key-7',
  'mail@example.com',
  'nested-token-8',
  'url-token-9',
  'oauth-code-10'
];
lines = capture(JSON_ENV, () => {
  log.warn('x', {
    password: SECRETS[0],
    joinToken: SECRETS[1],
    accessToken: SECRETS[2],
    refresh_token: SECRETS[3],
    Authorization: `Bearer ${SECRETS[4]}`,
    'x-tv-secret': SECRETS[5],
    TMDB_API_KEY: SECRETS[6],
    apiKey: SECRETS[6],
    email: SECRETS[7],
    headers: { nested: [{ spotifyToken: SECRETS[8] }] },
    playerName: 'Anna'
  });
  log.error('y', { err: new Error(`Falla https://api/x?access_token=${SECRETS[9]}&code=${SECRETS[10]} amb Bearer ${SECRETS[4]}`) });
});
const all = lines.join('\n');
for (const secret of SECRETS) assert.ok(!all.includes(secret), `s'ha filtrat ${secret}`);
assert.ok(all.includes('[redacted]'));
assert.strictEqual(JSON.parse(lines[0]).playerName, 'Anna', 'els camps no sensibles es conserven');
assert.strictEqual(JSON.parse(lines[0]).headers.nested[0].spotifyToken, '[redacted]');
const errEntry = JSON.parse(lines[1]);
assert.strictEqual(errEntry.err.name, 'Error');
assert.ok(errEntry.err.stack.includes('logger-test.js'), 'els errors conserven el stack');

// Cicles i profunditat
lines = capture(JSON_ENV, () => log.info('mail', { header: 'app/1.0 (persona@example.com)' }));
assert.ok(!lines[0].includes('persona@example.com'), 'els correus dins de text es netegen');
assert.ok(lines[0].includes('[email]'));

const cyclic = { a: 1 };
cyclic.self = cyclic;
lines = capture(JSON_ENV, () => log.info('c', { cyclic }));
assert.strictEqual(JSON.parse(lines[0]).cyclic.self, '[circular]');

// requestId per context, sense barrejar peticions concurrents
async function main() {
  const out = [];
  const restore = log.setSink(line => out.push(JSON.parse(line)));
  const saved = { NODE_ENV: process.env.NODE_ENV, LOG_FORMAT: process.env.LOG_FORMAT, LOG_LEVEL: process.env.LOG_LEVEL };
  process.env.NODE_ENV = 'development';
  process.env.LOG_FORMAT = 'json';
  delete process.env.LOG_LEVEL;
  try {
    const request = (id, delay) =>
      log.runWithRequest(id, async () => {
        log.info('start', { n: id });
        await new Promise(resolve => setTimeout(resolve, delay));
        log.info('end', { n: id });
      });
    await Promise.all([request('r1', 20), request('r2', 5)]);
    log.info('outside');
  } finally {
    restore();
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
  assert.strictEqual(out.length, 5);
  for (const item of out.filter(item => item.n)) assert.strictEqual(item.requestId, item.n);
  assert.strictEqual(out.at(-1).requestId, undefined);
  console.log('Logger test OK · format, nivells, child, redacció de secrets i requestId');
}

main().catch(error => {
  console.error(`Logger test ERROR: ${error.stack}`);
  process.exit(1);
});
