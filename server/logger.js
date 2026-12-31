// Logger estructurat: una línia per esdeveniment a stdout, sense dependències.
// log.info('game.created', { gameId }) · log.child({ gameId }).warn('player.join_rejected', { reason })
// Nivell amb LOG_LEVEL (debug|info|warn|error|silent) i format amb LOG_FORMAT (json|pretty); es llegeixen a cada crida.
const { AsyncLocalStorage } = require('async_hooks');
require('./state'); // carrega .env/config.env abans de llegir LOG_LEVEL

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40, silent: 100 };
const REDACTED = '[redacted]';
const MAX_DEPTH = 6;
// Un camp és sensible si la seva clau (en minúscules i sense separadors) acaba amb algun d'aquests sufixos.
const SENSITIVE_SUFFIXES = ['password', 'passwd', 'token', 'secret', 'authorization', 'apikey', 'cookie', 'email', 'privatekey'];

const context = new AsyncLocalStorage();
let sink = line => process.stdout.write(`${line}\n`);

const isSensitiveKey = key => {
  const normalized = String(key)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  return SENSITIVE_SUFFIXES.some(suffix => normalized.endsWith(suffix));
};

// Elimina credencials que arribin dins d'un text lliure (missatges d'error, URLs).
function scrubText(text) {
  return String(text)
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '[email]')
    .replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi, '$1 [redacted]')
    .replace(/\b([\w-]*(?:token|secret|password|api_?key|code))=([^&\s"']+)/gi, '$1=[redacted]');
}

function serializeError(error) {
  return {
    name: error.name,
    message: scrubText(error.message),
    ...(error.code ? { code: error.code } : {}),
    stack: scrubText(error.stack || '')
  };
}

function sanitize(value, depth = 0, seen = new WeakSet()) {
  if (value instanceof Error) return serializeError(value);
  if (typeof value === 'string') return scrubText(value);
  if (value === null || typeof value !== 'object') return typeof value === 'function' ? undefined : value;
  if (seen.has(value)) return '[circular]';
  if (depth >= MAX_DEPTH) return '[truncated]';
  seen.add(value);
  if (Array.isArray(value)) return value.map(item => sanitize(item, depth + 1, seen));
  const out = {};
  for (const [key, item] of Object.entries(value)) out[key] = isSensitiveKey(key) ? REDACTED : sanitize(item, depth + 1, seen);
  return out;
}

const currentLevel = (env = process.env) => {
  const requested = String(env.LOG_LEVEL || '')
    .trim()
    .toLowerCase();
  if (requested in LEVELS) return LEVELS[requested];
  return env.NODE_ENV === 'test' ? LEVELS.silent : LEVELS.info;
};

const currentFormat = (env = process.env) => {
  const requested = String(env.LOG_FORMAT || '')
    .trim()
    .toLowerCase();
  if (requested === 'json' || requested === 'pretty') return requested;
  return env.NODE_ENV === 'production' || env.VERCEL ? 'json' : 'pretty';
};

const prettyValue = value => {
  if (typeof value === 'string') return /^[^\s"=]+$/.test(value) ? value : JSON.stringify(value);
  return JSON.stringify(value);
};

const isSerializedError = value =>
  Boolean(value) && typeof value === 'object' && typeof value.message === 'string' && typeof value.stack === 'string';

// Línia llegible: els errors es mostren com `err="Nom: missatge"` i el stack només s'imprimeix als `error`.
function formatPretty(entry) {
  const { ts, level, event, ...rest } = entry;
  const stacks = [];
  const fields = Object.entries(rest)
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => {
      if (!isSerializedError(value)) return `${key}=${prettyValue(value)}`;
      if (level === 'error' && value.stack) stacks.push(value.stack);
      return `${key}=${prettyValue(`${value.name}: ${value.message}`)}`;
    })
    .join(' ');
  const head = `${ts.slice(11, 23)} ${level.toUpperCase().padEnd(5)} ${event}`;
  return `${head}${fields ? ` ${fields}` : ''}${stacks.length ? `\n${stacks.join('\n')}` : ''}`;
}

function write(level, event, fields, base) {
  if (LEVELS[level] < currentLevel()) return;
  const requestId = context.getStore()?.requestId;
  const safe = sanitize({ ...base, ...fields });
  const entry = { ts: new Date().toISOString(), level, event, ...(requestId ? { requestId } : {}), ...safe };
  entry.ts = new Date().toISOString();
  entry.level = level;
  entry.event = event;
  try {
    sink(currentFormat() === 'json' ? JSON.stringify(entry) : formatPretty(entry));
  } catch {
    // El logging mai ha de trencar una petició.
  }
}

function createLogger(base = {}) {
  return {
    debug: (event, fields) => write('debug', event, fields, base),
    info: (event, fields) => write('info', event, fields, base),
    warn: (event, fields) => write('warn', event, fields, base),
    error: (event, fields) => write('error', event, fields, base),
    child: fields => createLogger({ ...base, ...fields })
  };
}

const runWithRequest = (requestId, fn) => context.run({ requestId }, fn);
const currentRequestId = () => context.getStore()?.requestId || null;
// Només per als tests: substitueix stdout i retorna la funció per restaurar-lo.
const setSink = fn => {
  const previous = sink;
  sink = fn;
  return () => {
    sink = previous;
  };
};

module.exports = { ...createLogger(), createLogger, runWithRequest, currentRequestId, setSink, sanitize, scrubText, LEVELS };
