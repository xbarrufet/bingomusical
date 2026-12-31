// Client de LRCLIB que respecta els seus límits d'ús: identificació, ritme màxim, pausa en un 429 i prioritats.
// Un sol worker envia les peticions d'una en una; les de la cançó que sona (`interactive`) passen davant de les
// de precàrrega (`background`). `now`/`sleep`/`random` són injectables perquè els tests no esperin temps real.
const { version } = require('../../package.json');
const log = require('../logger');

const MINUTE_MS = 60 * 1000;
const DEFAULT_RETRY_MS = 30 * 1000;
const MAX_PAUSE_MS = 5 * MINUTE_MS;
const MAX_RETRIES = 2;
const JITTER = 0.3;

class RateLimitedError extends Error {
  constructor(retryAfterMs) {
    super(`LRCLIB limita les peticions; es pot reintentar d'aquí ${Math.ceil(retryAfterMs / 1000)} s`);
    this.name = 'RateLimitedError';
    this.rateLimited = true;
    this.retryAfterMs = retryAfterMs;
  }
}

function positiveInt(value, fallback) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

// Nom i versió reals; el contacte només si l'operador el defineix (mai dades personals per defecte).
function userAgent(env = process.env) {
  const contact = String(env.LRCLIB_CONTACT || '').trim();
  return `BingoMusical/${version}${contact ? ` (${contact})` : ''}`;
}

// `Retry-After` pot ser un enter de segons o una data HTTP; retorna ms o null si no es pot interpretar.
function parseRetryAfter(value, nowMs) {
  const text = String(value ?? '').trim();
  if (!text) return null;
  if (/^\d+$/.test(text)) return Number(text) * 1000;
  const date = Date.parse(text);
  return Number.isNaN(date) ? null : Math.max(0, date - nowMs);
}

function createLrclibClient(options = {}) {
  const env = options.env || process.env;
  const fetchImpl = options.fetchImpl || ((...args) => fetch(...args));
  const now = options.now || Date.now;
  const sleep = options.sleep || (ms => new Promise(resolve => setTimeout(resolve, ms)));
  const random = options.random || Math.random;
  const maxPerMinute = positiveInt(options.maxPerMinute ?? env.LRCLIB_MAX_PER_MINUTE, 60);
  const minIntervalMs = positiveInt(options.minIntervalMs ?? env.LRCLIB_MIN_INTERVAL_MS, 300);
  const defaultRetryMs = options.defaultRetryMs ?? DEFAULT_RETRY_MS;
  const timeoutMs = options.timeoutMs ?? 6000;
  const baseUrl = () => String(options.baseUrl || env.LRCLIB_BASE_URL || 'https://lrclib.net').replace(/\/+$/, '');

  const queues = { interactive: [], background: [] };
  const starts = []; // marques de temps de les peticions del darrer minut
  let pausedUntil = 0;
  let lastStart = -Infinity;
  let running = false;

  const pausedForMs = () => Math.max(0, pausedUntil - now());

  // Espera fins que el ritme, la finestra d'un minut i la pausa global permeten enviar.
  async function waitForTurn() {
    for (;;) {
      const t = now();
      while (starts.length && starts[0] <= t - MINUTE_MS) starts.shift();
      const waits = [pausedUntil - t, lastStart + minIntervalMs - t];
      if (starts.length >= maxPerMinute) waits.push(starts[0] + MINUTE_MS - t);
      const wait = Math.max(0, ...waits);
      if (!wait) return;
      await sleep(wait);
    }
  }

  function startPause(retryAfterHeader) {
    const base = Math.min(parseRetryAfter(retryAfterHeader, now()) ?? defaultRetryMs, MAX_PAUSE_MS);
    const delay = Math.round(base * (1 + random() * JITTER));
    pausedUntil = Math.max(pausedUntil, now() + delay);
    return pausedForMs();
  }

  async function perform(job) {
    const url = `${baseUrl()}${job.path}?${new URLSearchParams(job.params)}`;
    const t = now();
    lastStart = t;
    starts.push(t);
    const response = await fetchImpl(url, { headers: { 'User-Agent': userAgent(env) }, signal: AbortSignal.timeout(timeoutMs) });
    if (response.status === 429) return { rateLimited: true, retryAfter: response.headers?.get?.('retry-after') };
    if (response.status === 404) {
      log.debug('external.request', { service: 'lrclib', path: job.path, status: 404, durationMs: now() - t });
      return { value: null };
    }
    if (!response.ok) throw new Error(`LRCLIB ha respost ${response.status}`);
    log.debug('external.request', { service: 'lrclib', path: job.path, status: response.status, durationMs: now() - t });
    return { value: await response.json() };
  }

  async function pump() {
    if (running) return;
    running = true;
    try {
      while (queues.interactive.length || queues.background.length) {
        const job = queues.interactive.shift() || queues.background.shift();
        // La precàrrega no espera una pausa: es reporta perquè el client la reprengui.
        if (job.priority === 'background' && pausedForMs() > 0) {
          job.reject(new RateLimitedError(pausedForMs()));
          continue;
        }
        try {
          await waitForTurn();
          const result = await perform(job);
          if (!result.rateLimited) {
            job.resolve(result.value);
            continue;
          }
          const retryAfterMs = startPause(result.retryAfter);
          log.warn('external.rate_limited', {
            service: 'lrclib',
            path: job.path,
            status: 429,
            priority: job.priority,
            retryAfterMs,
            willRetry: job.priority !== 'background' && job.retriesLeft > 0
          });
          if (job.priority === 'background' || job.retriesLeft <= 0) {
            job.reject(new RateLimitedError(retryAfterMs));
            continue;
          }
          job.retriesLeft--;
          queues.interactive.unshift(job);
        } catch (error) {
          log.warn('external.error', { service: 'lrclib', path: job.path, priority: job.priority, message: error.message });
          job.reject(error);
        }
      }
    } finally {
      running = false;
    }
  }

  // Retorna el JSON de LRCLIB, `null` si no existeix (404) o llança (`RateLimitedError` si es limita).
  function request(path, params, { priority = 'interactive' } = {}) {
    return new Promise((resolve, reject) => {
      queues[priority === 'background' ? 'background' : 'interactive'].push({
        path,
        params,
        priority: priority === 'background' ? 'background' : 'interactive',
        retriesLeft: MAX_RETRIES,
        resolve,
        reject
      });
      pump();
    });
  }

  return { request, pausedForMs, userAgent: () => userAgent(env) };
}

const defaultClient = createLrclibClient();

module.exports = { createLrclibClient, defaultClient, RateLimitedError, parseRetryAfter, positiveInt, userAgent };
