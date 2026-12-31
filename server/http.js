const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { publicDir } = require('./state');
const { api } = require('./api');
const { spotifyCallback } = require('./services/spotify-service');
const { send } = require('./response');
const { mode } = require('./mode');
const log = require('./logger');

// Errors de programació: són bugs, no missatges per a l'usuari. La resta d'errors conserven estat i text.
const PROGRAMMING_ERRORS = [TypeError, ReferenceError, RangeError, EvalError, URIError, SyntaxError];

// Rutes molt freqüents (polling) o sense interès de negoci: es registren a debug quan van bé.
const QUIET_GET = /^\/api\/(health|mode|network|auth\/(config|me)|tv\/.*|games\/[^/]+)$/;
const QUIET_POST = /^\/api\/games\/[^/]+\/heartbeat$/;
const GAME_PATH = /^\/api\/games\/([^/]+)/;

function accessFields(req, url, res, startedAt) {
  const gameId = GAME_PATH.exec(url.pathname)?.[1];
  const known = gameId && !['catalog'].includes(gameId);
  return {
    method: req.method,
    path: known ? url.pathname.replace(GAME_PATH, '/api/games/:gameId') : url.pathname,
    ...(known ? { gameId } : {}),
    status: res.statusCode,
    durationMs: Date.now() - startedAt
  };
}

function logAccess(req, url, res, startedAt) {
  const fields = accessFields(req, url, res, startedAt);
  const quiet =
    !url.pathname.startsWith('/api/') ||
    (req.method === 'GET' && QUIET_GET.test(url.pathname)) ||
    (req.method === 'POST' && QUIET_POST.test(url.pathname));
  const level = fields.status >= 500 ? 'error' : fields.status >= 400 ? 'warn' : quiet ? 'debug' : 'info';
  log[level]('http.request', fields);
}

// Tradueix una excepció a estat i missatge de resposta, i la registra amb el nivell que toca.
function failRequest(res, req, url, error) {
  const requestId = log.currentRequestId();
  const programming = !error?.status && PROGRAMMING_ERRORS.some(type => error instanceof type);
  const status = programming ? 500 : error?.status || 400;
  if (programming) log.error('http.error', { method: req.method, path: url.pathname, status, err: error });
  else if (error?.status) log.warn('http.error', { method: req.method, path: url.pathname, status, message: error.message });
  else log.warn('http.error', { method: req.method, path: url.pathname, status, err: error });
  if (res.headersSent) return res.end();
  send(res, status, programming ? { error: 'Error intern', requestId } : { error: error.message });
}

async function handleHttpRequest(req, res) {
  const requestId = crypto.randomUUID().slice(0, 8);
  res.setHeader('X-Request-Id', requestId);
  return log.runWithRequest(requestId, () => handleRequest(req, res));
}

async function handleRequest(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const startedAt = Date.now();
  res.once('finish', () => logAccess(req, url, res, startedAt));
  try {
    if (req.method === 'GET' && (url.pathname === '/callback' || url.pathname === '/api/spotify/callback')) {
      await spotifyCallback(req, res, url);
      return;
    }
    if (url.pathname.startsWith('/api/')) {
      await api(req, res, url);
      return;
    }
    const shellRoute =
      url.pathname === '/' ||
      url.pathname === '/admin' ||
      url.pathname.startsWith('/admin/') ||
      url.pathname === '/player' ||
      url.pathname.startsWith('/player/') ||
      url.pathname === '/smarttv' ||
      url.pathname.startsWith('/smarttv/') ||
      url.pathname === '/settings' ||
      url.pathname.startsWith('/settings/');
    // /admin-home.js és l'única peça del front que depèn del mode: se serveix el fitxer del mode actiu.
    const requested = url.pathname === '/admin-home.js' ? `/js/modes/${mode}.js` : shellRoute ? '/index.html' : url.pathname;
    const file = path.normalize(path.join(publicDir, requested));
    if (!file.startsWith(publicDir)) {
      res.writeHead(403);
      res.end();
      return;
    }
    const ext = path.extname(file);
    const mime =
      {
        '.html': 'text/html; charset=utf-8',
        '.css': 'text/css; charset=utf-8',
        '.js': 'text/javascript; charset=utf-8',
        '.json': 'application/json; charset=utf-8',
        '.webmanifest': 'application/manifest+json; charset=utf-8',
        '.svg': 'image/svg+xml',
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg'
      }[ext] || 'application/octet-stream';
    fs.readFile(file, (err, content) => {
      if (err) {
        res.writeHead(404);
        res.end('No trobat');
        return;
      }
      res.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'no-store' });
      res.end(content);
    });
  } catch (error) {
    failRequest(res, req, url, error);
  }
}

module.exports = { handleHttpRequest };
