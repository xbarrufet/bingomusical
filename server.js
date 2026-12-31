const http = require('http');
const { port } = require('./server/state');
const { handleHttpRequest } = require('./server/http');
const { mode } = require('./server/mode');
const log = require('./server/logger');

if (require.main === module) {
  const server = http.createServer(handleHttpRequest);
  server.listen(port, '0.0.0.0', () => {
    // El banner es manté a stdout: els tests i els scripts d'arrencada esperen aquest text.
    console.log(`Bingo Musical disponible a http://localhost:${port}`);
    log.info('server.started', { port, mode });
  });
}

module.exports = { handleHttpRequest };
