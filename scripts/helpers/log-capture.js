// Captura els logs estructurats d'un test: `const capture = captureLogs(); ...; capture.events('game.created'); capture.restore();`
const log = require('../../server/logger');

function captureLogs(level = 'debug') {
  const saved = { NODE_ENV: process.env.NODE_ENV, LOG_FORMAT: process.env.LOG_FORMAT, LOG_LEVEL: process.env.LOG_LEVEL };
  process.env.LOG_FORMAT = 'json';
  process.env.LOG_LEVEL = level;
  const lines = [];
  const restoreSink = log.setSink(line => lines.push(line));
  return {
    lines,
    entries: () => lines.map(line => JSON.parse(line)),
    events: name => lines.map(line => JSON.parse(line)).filter(entry => entry.event === name),
    text: () => lines.join('\n'),
    clear: () => (lines.length = 0),
    restore() {
      restoreSink();
      for (const [key, value] of Object.entries(saved)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
  };
}

module.exports = { captureLogs };
