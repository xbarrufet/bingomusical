require('./helpers/only-mode')('local');
const assert = require('assert');
const fs = require('fs');

const source = require('./helpers/frontend-source').frontendSource();
const read = file => fs.readFileSync(file, 'utf8');
const screenFiles = fs
  .readdirSync('public/js/screen', { recursive: true })
  .filter(file => file.endsWith('.js'))
  .map(file => `public/js/screen/${file}`);

// QR d'unió: es prepara a la sala d'espera comuna i el mateix shell serveix Bingo, Descobriment i Hitster.
const lobby = read('public/js/screen/lobby.js');
assert.match(lobby, /loadJoinInfo/);
assert.match(lobby, /\/player\?room=\$\{room\}/);
assert.match(lobby, /qr\.createSvgTag/);
const shell = read('public/js/screen/shell.js');
assert.match(shell, /id="screen-lobby"/);
assert.match(shell, /adapter\.acceptsPlayers \? joinPanelHtml/);
assert.match(shell, /toggle\(lobbyBox, phase === 'lobby'/);
assert.match(shell, /toggle\(sideBox, phase !== 'lobby'/);

// Hitster: la validació d'una resposta es fa des de la TV vinculada, no la revisió de dades de la cançó.
const hitster = read('public/js/screen/adapters/hitster.js');
assert.match(hitster, /canValidate && answer && round\?\.status !== 'answering' \? player\.id : null/);
assert.match(source, /data-toggle-player/);
assert.ok(!source.includes('screen-validation-controls"><button'), 'Els botons OK/No han de ser substituïts per la insígnia clicable');
for (const file of screenFiles) {
  const code = read(file);
  assert.ok(
    !code.includes('hitster/data/edit') && !code.includes('hitster/data/confirm'),
    `${file}: la TV no edita ni confirma dades de Hitster`
  );
  assert.ok(!code.includes('data-tv-review') && !code.includes('Dades OK'), `${file}: la TV no mostra controls de revisió de dades`);
}
assert.ok(!fs.existsSync('public/js/screen/hitster-screen.js'), 'Hitster ja no té una pantalla de TV pròpia');

// Cada família usa el seu adaptador comú de la TV (Hitster BSO i Hits comparteixen família).
const entry = read('public/js/screen/screen.js');
assert.ok(
  /hitster:\s*\(id, initial\) => hitsterAdapter\(\{ id, initial \}\)/.test(entry),
  "la família hitster ha de continuar usant l'adaptador Hitster"
);
assert.ok(!entry.includes("'hitster-bso'"), 'el despatx de la TV no ha de dependre de llistes de tipus de joc');
assert.ok(!/karaoke/i.test(entry), 'el despatx de la TV ja no coneix Karaoke');

// Botó d'inici comú: mateix text en tots els jocs, i Descobriment (sense sala d'espera real) l'activa sense jugadors.
assert.match(lobby, /Començar partida · \$\{connected\}/);
assert.match(read('public/js/screen/adapters/bingo.js'), /start: 'draw'/);

console.log("Hitster screen test OK · shell comú, sala d'espera idèntica i cap revisió de dades a la TV");
