// Text de tots els mòduls del frontend (`public/js`), per als tests que comproven que una peça de codi hi continua existint.
const fs = require('fs');
const path = require('path');

function listJs(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? listJs(full) : entry.name.endsWith('.js') ? [full] : [];
  });
}

module.exports = {
  frontendSource: () =>
    listJs(path.join(__dirname, '..', '..', 'public', 'js'))
      .sort()
      .map(file => fs.readFileSync(file, 'utf8'))
      .join('\n')
};
