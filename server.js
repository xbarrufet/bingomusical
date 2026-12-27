const http = require('http');
const { port } = require('./server/state');
const { handleHttpRequest } = require('./server/http');

if (require.main === module) {
  const server = http.createServer(handleHttpRequest);
  server.listen(port, '0.0.0.0', () => console.log(`Bingo Musical disponible a http://localhost:${port}`));
}

module.exports = { handleHttpRequest };
