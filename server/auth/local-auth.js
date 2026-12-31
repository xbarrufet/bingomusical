// Mode local: usuaris i sessions propis a SQLite. Mateix contracte que supabase-auth.js.
// Contrasenyes amb scrypt (sal per usuari); sessions amb token opac de què només es desa el hash.
const crypto = require('crypto');
const store = require('../db/sqlite');
const { send } = require('../response');
const log = require('../logger');

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const MIN_PASSWORD = 8;
const MAX_PASSWORD = 200;
const MAX_ATTEMPTS = 5;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const attempts = new Map();

store.purgeSessions();

function authError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function signupOpen(env = process.env) {
  return !['0', 'false', 'no'].includes(
    String(env.BINGO_ALLOW_SIGNUP ?? '1')
      .trim()
      .toLowerCase()
  );
}

function bearerToken(req) {
  const value = req.headers?.authorization || '';
  return value.startsWith('Bearer ') ? value.slice(7).trim() : null;
}
const hashToken = token => crypto.createHash('sha256').update(String(token)).digest('hex');

function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  return `scrypt$${salt.toString('base64url')}$${crypto.scryptSync(password, salt, 64).toString('base64url')}`;
}
function verifyPassword(password, stored) {
  const [scheme, saltText, hashText] = String(stored || '').split('$');
  if (scheme !== 'scrypt' || !saltText || !hashText) return false;
  const expected = Buffer.from(hashText, 'base64url');
  const actual = crypto.scryptSync(password, Buffer.from(saltText, 'base64url'), expected.length);
  return crypto.timingSafeEqual(actual, expected);
}
// Hash fals per gastar el mateix temps quan l'usuari no existeix.
const DUMMY_HASH = hashPassword('contrasenya-inexistent');

function cleanUsername(value) {
  const username = String(value || '').trim();
  if (username.length < 3 || username.length > 40) throw authError(400, 'El nom d’usuari ha de tenir entre 3 i 40 caràcters');
  if (/\s/.test(username)) throw authError(400, 'El nom d’usuari no pot tenir espais');
  return username;
}
function checkPassword(value) {
  const password = String(value || '');
  if (password.length < MIN_PASSWORD) throw authError(400, `La contrasenya ha de tenir almenys ${MIN_PASSWORD} caràcters`);
  if (password.length > MAX_PASSWORD) throw authError(400, 'La contrasenya és massa llarga');
  return password;
}

function publicUser(user) {
  return { id: user.id, email: user.username, user_metadata: { display_name: user.username } };
}

function startSession(user) {
  const token = crypto.randomBytes(32).toString('base64url');
  store.createSession(hashToken(token), user.id, Date.now() + SESSION_TTL_MS);
  return { token, user: publicUser(user) };
}

function register({ username, password } = {}) {
  if (!signupOpen()) throw authError(403, 'L’alta de nous usuaris està tancada');
  const name = cleanUsername(username);
  const secret = checkPassword(password);
  if (store.findUserByName(name)) throw authError(409, 'Aquest nom d’usuari ja existeix');
  const user = { id: crypto.randomUUID(), username: name, passwordHash: hashPassword(secret) };
  store.createUser(user);
  log.info('auth.register', { userId: user.id, username: name });
  return startSession(user);
}

function login({ username, password } = {}, ip) {
  const key = `${String(username || '')
    .trim()
    .toLowerCase()}|${ip || ''}`;
  const now = Date.now();
  const entry = attempts.get(key);
  if (entry && entry.resetAt > now && entry.count >= MAX_ATTEMPTS) {
    log.warn('auth.login_blocked', { username: String(username || '').trim(), ip });
    throw authError(429, 'Massa intents fallits. Torna-ho a provar d’aquí una estona.');
  }
  const user = store.findUserByName(String(username || '').trim());
  const passwordOk = verifyPassword(String(password || ''), user ? user.passwordHash : DUMMY_HASH);
  if (!user || !passwordOk) {
    const current = entry && entry.resetAt > now ? entry : { count: 0, resetAt: now + ATTEMPT_WINDOW_MS };
    current.count += 1;
    attempts.set(key, current);
    log.warn('auth.login_failed', { username: String(username || '').trim(), ip, attempts: current.count });
    throw authError(401, 'Nom d’usuari o contrasenya incorrectes');
  }
  attempts.delete(key);
  log.info('auth.login', { userId: user.id, username: user.username, ip });
  return startSession(user);
}

function logout(req) {
  const token = bearerToken(req);
  if (!token) return;
  const user = store.findSessionUser(hashToken(token));
  store.deleteSession(hashToken(token));
  if (user) log.info('auth.logout', { userId: user.id, username: user.username });
}

async function authenticateOrganizer(req) {
  if (process.env.NODE_ENV === 'test' && process.env.BINGO_TEST_AUTH_BYPASS === '1') return { id: 'test-organizer', testBypass: true };
  const token = bearerToken(req);
  if (!token) return null;
  const user = store.findSessionUser(hashToken(token));
  return user ? publicUser(user) : null;
}

// Retorna l'organitzador o respon 401/403 i retorna null. Si es passa `game`, ha de ser-ne el propietari.
async function requireOrganizer(req, res, game) {
  const user = await authenticateOrganizer(req);
  if (!user) {
    log.warn('auth.unauthorized', { ...(game ? { gameId: game.id } : {}) });
    send(res, 401, { error: 'Cal iniciar sessió com a organitzador', code: 'organizer_auth_required' });
    return null;
  }
  if (!user.testBypass && game && game.hostId !== user.id) {
    log.warn('auth.forbidden', { gameId: game.id, organizerId: user.id });
    send(res, 403, { error: 'No tens permisos sobre aquesta partida' });
    return null;
  }
  return user;
}

function authConfig() {
  return { configured: true, mode: 'local', signupOpen: signupOpen() };
}

module.exports = { bearerToken, authenticateOrganizer, requireOrganizer, authConfig, register, login, logout, signupOpen };
