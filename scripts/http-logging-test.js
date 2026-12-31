require('./helpers/only-mode')('local');
const assert = require('assert');
const http = require('http');
const log = require('../server/logger');
const { body } = require('../server/response');

// Substitueix l'enrutador abans de carregar http.js perquè llenci cada tipus d'error.
const apiModule = require('../server/api');
const realApi = apiModule.api;
apiModule.api = async (req, res, url) => {
  if (url.pathname === '/api/boom-type') null.token; // TypeError real
  if (url.pathname === '/api/boom-secret') throw new TypeError('Falla amb access_token=SECRET-ABC123 i Bearer SECRET-XYZ789');
  if (url.pathname === '/api/boom-plain') throw new Error('Obre Spotify en un dispositiu actiu');
  if (url.pathname === '/api/boom-status') throw Object.assign(new Error('No permès'), { status: 403 });
  if (url.pathname === '/api/boom-json') await body(req);
  return realApi(req, res, url);
};
const { handleHttpRequest } = require('../server/http');

const env = { NODE_ENV: 'development', LOG_FORMAT: 'json', LOG_LEVEL: 'debug' };

async function main() {
  const saved = Object.fromEntries(Object.keys(env).map(key => [key, process.env[key]]));
  Object.assign(process.env, env);
  const lines = [];
  const restore = log.setSink(line => lines.push(JSON.parse(line)));
  const server = http.createServer(handleHttpRequest);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (path, options = {}) => {
    lines.length = 0;
    const response = await fetch(base + path, options);
    const text = await response.text();
    await new Promise(resolve => setTimeout(resolve, 20)); // 'finish' és asíncron respecte a la resposta del client
    let data;
    try {
      data = JSON.parse(text);
    } catch {}
    return { response, data, logs: [...lines] };
  };
  try {
    // Petició normal: debug (polling/estàtic), amb requestId, ruta sense querystring i capçalera X-Request-Id
    let result = await call('/api/health?token=QUERY-SECRET-1');
    let access = result.logs.find(item => item.event === 'http.request');
    assert.ok(access, 'falta http.request');
    assert.strictEqual(access.level, 'debug');
    assert.strictEqual(access.status, 200);
    assert.strictEqual(access.method, 'GET');
    assert.strictEqual(access.path, '/api/health');
    assert.ok(Number.isInteger(access.durationMs));
    assert.ok(access.requestId);
    assert.strictEqual(result.response.headers.get('x-request-id'), access.requestId);
    assert.ok(!JSON.stringify(result.logs).includes('QUERY-SECRET-1'), 'el querystring no ha d’aparèixer');

    // Estàtic i polling → debug; 404 d'API → warn
    result = await call('/');
    assert.strictEqual(result.logs.find(item => item.event === 'http.request').level, 'debug');
    result = await call('/api/ruta-inexistent');
    access = result.logs.find(item => item.event === 'http.request');
    assert.strictEqual(access.level, 'warn');
    assert.strictEqual(access.status, 404);

    // Ruta de partida: gameId a part i path normalitzat; 404 de partida
    result = await call('/api/games/ZZZZZZ');
    access = result.logs.find(item => item.event === 'http.request');
    assert.strictEqual(access.gameId, 'ZZZZZZ');
    assert.strictEqual(access.path, '/api/games/:gameId');
    assert.strictEqual(access.level, 'warn');

    // Error de programació → 500 genèric amb requestId, error amb stack, sense filtrar el missatge intern
    result = await call('/api/boom-type');
    assert.strictEqual(result.response.status, 500);
    assert.strictEqual(result.data.error, 'Error intern');
    assert.strictEqual(result.data.requestId, result.response.headers.get('x-request-id'));
    const failure = result.logs.find(item => item.event === 'http.error');
    assert.strictEqual(failure.level, 'error');
    assert.strictEqual(failure.status, 500);
    assert.strictEqual(failure.requestId, result.data.requestId);
    assert.ok(failure.err.stack.includes('TypeError'));
    assert.strictEqual(result.logs.find(item => item.event === 'http.request').level, 'error');

    // Secrets dins del missatge d'un error → ni a la resposta ni als logs
    result = await call('/api/boom-secret');
    assert.strictEqual(result.response.status, 500);
    const dump = JSON.stringify(result.logs) + JSON.stringify(result.data);
    assert.ok(!dump.includes('SECRET-ABC123') && !dump.includes('SECRET-XYZ789'), dump);

    // Error pla amb missatge d'usuari → 400 amb el mateix text, warn amb stack
    result = await call('/api/boom-plain');
    assert.strictEqual(result.response.status, 400);
    assert.strictEqual(result.data.error, 'Obre Spotify en un dispositiu actiu');
    const plain = result.logs.find(item => item.event === 'http.error');
    assert.strictEqual(plain.level, 'warn');
    assert.ok(plain.err.stack);

    // Error amb estat → mateix estat i missatge, warn sense stack
    result = await call('/api/boom-status');
    assert.strictEqual(result.response.status, 403);
    assert.strictEqual(result.data.error, 'No permès');
    const withStatus = result.logs.find(item => item.event === 'http.error');
    assert.strictEqual(withStatus.level, 'warn');
    assert.strictEqual(withStatus.err, undefined);
    assert.strictEqual(withStatus.message, 'No permès');

    // JSON invàlid → 400 "JSON invàlid", warn
    result = await call('/api/boom-json', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{trencat' });
    assert.strictEqual(result.response.status, 400);
    assert.strictEqual(result.data.error, 'JSON invàlid');
    assert.strictEqual(result.logs.find(item => item.event === 'http.error').level, 'warn');

    // Peticions concurrents: cada línia porta el seu requestId
    lines.length = 0;
    const [a, b] = await Promise.all([fetch(`${base}/api/boom-plain`), fetch(`${base}/api/boom-status`)]);
    await new Promise(resolve => setTimeout(resolve, 20));
    for (const response of [a, b]) {
      const id = response.headers.get('x-request-id');
      assert.ok(lines.filter(item => item.requestId === id).length >= 2, 'http.error i http.request amb el mateix requestId');
    }
    console.log('HTTP logging test OK · accés, requestId, classificació d’errors 4xx/500 i secrets fora dels logs');
  } finally {
    restore();
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    server.close();
    server.closeAllConnections?.();
  }
}

main().then(
  () => process.exit(0),
  error => {
    console.error(`HTTP logging test ERROR: ${error.stack}`);
    process.exit(1);
  }
);
