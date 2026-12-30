// Salta el test (sortint amb codi 0) si l'entorn demana un mode diferent del que el test cobreix.
// Sense BINGO_MODE a l'entorn, el test s'executa sempre; així `node scripts/x-test.js` segueix funcionant.
// Cal cridar-ho abans que el test fixi process.env.BINGO_MODE. `simple` és un àlies de `local`.
const path = require('path');

module.exports = function onlyMode(mode) {
  const requested = process.env.BINGO_MODE === 'simple' ? 'local' : process.env.BINGO_MODE;
  if (!requested || requested === mode) return;
  console.log(`SKIP ${path.basename(require.main.filename)}: només s'executa en mode ${mode} (BINGO_MODE=${requested})`);
  process.exit(0);
};
