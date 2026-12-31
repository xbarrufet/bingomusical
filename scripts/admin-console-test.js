// Contract test for the shared Admin song card and next button.
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const shared = read('public/js/admin/console.js');
assert.ok(shared.includes('id="admin-current-song-title"'));
assert.ok(shared.includes('id="admin-current-song-artist"'));
assert.ok(shared.includes('id="admin-current-song-year"'));
assert.ok(shared.includes('id="admin-current-song-number"'));
assert.ok(shared.includes('id="admin-next" type="button">Següent</button>'));
assert.ok(shared.includes('id="admin-pause" type="button">⏸ Pausa</button>'));
assert.ok(shared.includes('export function setAdminConsolePause'));
assert.ok(shared.indexOf('adminConsoleSongHtml()}${adminConsoleNextHtml({ reveal })}') >= 0, 'la fitxa comuna va abans del botó compartit');

const css = read('public/style-refinements.css');
assert.ok(css.includes('.admin-console .admin-console-current-song'));
assert.ok(css.includes('.admin-console .admin-console-actions .button'));
assert.ok(css.includes('.admin-console #admin-next.button.primary'));
assert.ok(css.includes("grid-template-areas:'cover meta number'"));
assert.ok(css.includes('.admin-console .admin-console-song-year { display:block; margin-top:8px;'));
assert.ok(css.includes('@media (max-width:760px) {\n  .admin-console .admin-console-current-song'));

const gameService = read('server/services/game-service.js');
const hitsterRounds = read('server/services/hitster/rounds.js');
const roundsModule = read('server/rounds.js');
assert.ok(
  roundsModule.includes('round.deadlineAt += now - round.timerPausedAt') && gameService.includes('resumeRoundTimer('),
  'Hitster resume preserves the remaining round time'
);
assert.ok(hitsterRounds.includes('game.paused || current.timerPausedAt'), 'Hitster timer does not expire while paused');
assert.ok(
  read('public/js/admin/hitster-admin.js').includes('visibleRound.deadlineAt - (visibleRound.timerPausedAt || Date.now())'),
  'Hitster Admin freezes the visible countdown at pause time'
);
assert.ok(
  read('public/js/player/hitster-player.js').includes('round.deadlineAt - (round.timerPausedAt || Date.now())'),
  'Hitster player freezes the visible countdown at pause time'
);
assert.ok(
  read('public/js/screen/adapters/hitster.js').includes('round.deadlineAt - now') &&
    read('public/js/screen/adapters/hitster.js').includes('round.timerPausedAt || Date.now()'),
  'Hitster TV freezes the visible countdown at pause time'
);
const bingoAdmin = read('public/js/admin/host.js');
assert.ok(bingoAdmin.includes('reveal: true'), 'Bingo usa el botó Revela de la botonera comuna');
assert.ok(shared.includes('id="admin-reveal"'), 'la botonera comuna té el botó Revela');
assert.ok(!bingoAdmin.includes('id="reveal-song"'), 'Bingo no duplica el botó Revela');
assert.ok(!bingoAdmin.includes('id="current-number"'), 'Bingo does not duplicate the number from the shared song card');
const waitingPlayer = read('public/js/player/mobile.js');
assert.ok(waitingPlayer.includes('waiting-brand"><img src="/imgs/bingo_logo_icon.png"'));
assert.ok(!waitingPlayer.includes('waiting-mark'), 'player waiting screen has no oversized check mark');
const hitsterAdmin = read('public/js/admin/hitster-admin.js');
assert.ok(!hitsterAdmin.includes('Apuntar color encertat'));
assert.ok(!hitsterAdmin.includes('data-ledger-player'));
const hitsterScreen = read('public/js/screen/adapters/hitster.js');
const tvControls = read('public/js/screen/tv-controls.js');
assert.ok(tvControls.includes('id="tv-toggle"'), 'la TV de Hitster fa servir els botons comuns de la TV');
assert.ok(tvControls.includes('post(current?.paused ? actions.resume : actions.pause)'), 'Pausa/Reprèn comuns a tots els jocs');
assert.ok(
  hitsterScreen.includes("reveal: 'hitster/reveal', next: 'hitster/round'"),
  'Hitster només canvia els endpoints de Revela i Nova pregunta'
);
const bingoScreen = read('public/js/screen/adapters/bingo.js');
const shell = read('public/js/screen/shell.js');
assert.ok(bingoScreen.includes('<span>Cançó en marxa...</span>'));
assert.ok(shell.includes("noSong: '<span>Partida iniciada</span><b>Esperant la cançó…</b>'"));
assert.ok(!shell.includes('<span>Partida iniciada</span><b>Preparats?</b>'));

for (const file of ['public/js/admin/host.js', 'public/js/admin/hitster-admin.js', 'public/js/karaoke.js']) {
  const source = read(file);
  assert.ok(source.includes('adminConsoleDashboard'), `${file} uses the shared Admin dashboard`);
  assert.ok(source.includes('renderAdminConsoleSong'), `${file} uses the shared song renderer`);
  assert.ok(source.includes('mountAdminConsoleNext'), `${file} uses the shared next button`);
  assert.ok(source.includes('mountAdminConsolePause'), `${file} uses the shared pause button`);
  assert.ok(!source.includes('id="admin-next"'), `${file} does not duplicate the next button markup`);
  assert.ok(!source.includes('id="admin-current-song-title"'), `${file} does not duplicate the song markup`);
}

console.log('Admin console test OK · shared song card, «Següent» and responsive styles come from one module');
