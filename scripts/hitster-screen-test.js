require('./helpers/only-mode')('local');
const assert = require('assert');
const fs = require('fs');

const source = require('./helpers/frontend-source').frontendSource();

assert.match(source, /prepareJoinQr/);
assert.match(source, /!joinQrReady/);
assert.match(source, /joinQrReady = true/);
assert.match(source, /\/player\?room=\$\{encodeURIComponent\(id\)\}/);
assert.match(source, /data\.status === 'lobby' && joinUrl/);
assert.match(source, /id="hitster-tv-join"/);
assert.match(source, /canValidate && answer && visibleRound\?\.status !== 'answering' \? `<span class="screen-validation-controls"/);
for (const gameType of ['hitster-bso', 'hitster-music', 'hitster-custom'])
  assert.ok(source.includes(`'${gameType}'`), `${gameType} ha de continuar usant la pantalla Hitster`);

console.log('Hitster screen test OK · QR al lobby i ocultació en començar');
