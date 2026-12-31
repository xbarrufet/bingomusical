require('./helpers/only-mode')('local');
process.env.BINGO_MODE = 'local';
process.env.NODE_ENV = 'test';
delete process.env.BINGO_TEST_AUTH_BYPASS;
delete process.env.BINGO_ALLOW_SIGNUP;
for (const key of ['SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY'])
  process.env[key] = '';

const assert = require('assert');
const crypto = require('crypto');
const { captureLogs } = require('./helpers/log-capture');
const localAuth = require('../server/auth/local-auth');

const randomText = () => crypto.randomBytes(9).toString('base64url');
const PASSWORD = randomText();
const WRONG = randomText();
const response = () => ({
  statusCode: null,
  writeHead(status) {
    this.statusCode = status;
  },
  end() {}
});

async function main() {
  const capture = captureLogs();
  try {
    const username = `anna-${randomText().toLowerCase()}`;
    const registered = localAuth.register({ username, password: PASSWORD });
    const [register] = capture.events('auth.register');
    assert.strictEqual(register.level, 'info');
    assert.strictEqual(register.userId, registered.user.id);
    assert.strictEqual(register.username, username);

    // Login correcte
    localAuth.login({ username, password: PASSWORD }, '10.0.0.1');
    const [login] = capture.events('auth.login');
    assert.strictEqual(login.userId, registered.user.id);
    assert.strictEqual(login.ip, '10.0.0.1');

    // Logins fallits fins al bloqueig
    for (let i = 0; i < 5; i++) assert.throws(() => localAuth.login({ username, password: WRONG }, '10.0.0.2'), /incorrectes/);
    const failed = capture.events('auth.login_failed');
    assert.strictEqual(failed.length, 5);
    assert.strictEqual(failed[0].level, 'warn');
    assert.strictEqual(failed[0].username, username);
    assert.strictEqual(failed[0].ip, '10.0.0.2');
    assert.throws(() => localAuth.login({ username, password: WRONG }, '10.0.0.2'), /Massa intents/);
    const [blocked] = capture.events('auth.login_blocked');
    assert.strictEqual(blocked.level, 'warn');
    assert.strictEqual(blocked.username, username);

    // Logout: s'identifica l'usuari abans d'esborrar la sessió
    localAuth.logout({ headers: { authorization: `Bearer ${registered.token}` } });
    const [logout] = capture.events('auth.logout');
    assert.strictEqual(logout.userId, registered.user.id);

    // 401 i 403 d'organitzador
    const anonymous = response();
    assert.strictEqual(await localAuth.requireOrganizer({ headers: {} }, anonymous, { id: 'G1', hostId: 'x' }), null);
    assert.strictEqual(anonymous.statusCode, 401);
    const [unauthorized] = capture.events('auth.unauthorized');
    assert.strictEqual(unauthorized.gameId, 'G1');
    const second = localAuth.register({ username: `bernat-${randomText().toLowerCase()}`, password: PASSWORD });
    const stranger = response();
    assert.strictEqual(
      await localAuth.requireOrganizer({ headers: { authorization: `Bearer ${second.token}` } }, stranger, { id: 'G1', hostId: 'altre' }),
      null
    );
    assert.strictEqual(stranger.statusCode, 403);
    const [forbidden] = capture.events('auth.forbidden');
    assert.strictEqual(forbidden.gameId, 'G1');
    assert.strictEqual(forbidden.organizerId, second.user.id);

    // Cap secret als logs: ni contrasenyes ni tokens de sessió
    const dump = capture.text();
    for (const secret of [PASSWORD, WRONG, registered.token, second.token]) assert.ok(!dump.includes(secret), `s'ha filtrat ${secret}`);
    console.log('Auth logging test OK · registre, login, intents fallits, bloqueig, logout, 401/403 i sense secrets');
  } finally {
    capture.restore();
  }
}

main().then(
  () => process.exit(0),
  error => {
    console.error(`Auth logging test ERROR: ${error.stack}`);
    process.exit(1);
  }
);
