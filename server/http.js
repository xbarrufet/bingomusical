const fs = require('fs');
const path = require('path');
const { publicDir } = require('./state');
const { api } = require('./api');
const { spotifyCallback } = require('./services/spotify-service');
const { send } = require('./response');
const { mode } = require('./mode');

async function handleHttpRequest(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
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
    send(res, 400, { error: error.message });
  }
}

module.exports = { handleHttpRequest };
