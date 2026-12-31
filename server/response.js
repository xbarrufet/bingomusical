const log = require('./logger');

// Les rutes que responen elles mateixes a un error el deixen igualment als logs: 5xx amb stack, la resta com a warn.
function logRouteError(error, status) {
  if (status >= 500) log.error('http.error', { status, err: error });
  else log.warn('http.error', { status, message: error?.message, ...(error?.code ? { code: error.code } : {}) });
}

function send(res, status, data, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...headers });
  res.end(JSON.stringify(data));
}

function body(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', chunk => (raw += chunk));
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(Object.assign(new Error('JSON invàlid'), { status: 400 }));
      }
    });
  });
}

module.exports = { send, body, logRouteError };
