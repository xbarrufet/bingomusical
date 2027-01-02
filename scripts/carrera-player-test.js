// Prova el binding sense DOM: mouse/touch comparteixen pointerdown i un contacte no envia dos cops.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { registerHooks } = require('module');

const publicUrl = pathToFileURL(path.join(__dirname, '..', 'public')).href;
registerHooks({
  resolve: (specifier, context, next) => next(specifier.startsWith('/js/') ? `${publicUrl}${specifier}` : specifier, context)
});

(async () => {
  const { bindCarreraBuzzInput } = await import('../public/js/player/carrera-input.js');
  const { carreraRankings } = await import('../public/js/core/carrera-presentation.js');
  const { carreraHasSong, carreraPromptLabel, carreraScreenPhase, carreraScreenSolution } =
    await import('../public/js/screen/carrera-model.js');
  const listeners = new Map();
  const root = {
    addEventListener: (type, handler) => listeners.set(type, handler),
    removeEventListener: type => listeners.delete(type)
  };
  const button = { disabled: false };
  const event = (type, extra = {}) => ({
    type,
    target: { closest: selector => (selector === '[data-carrera-buzz]' ? button : null) },
    preventDefault() {},
    ...extra
  });
  let presses = 0;
  const unbind = bindCarreraBuzzInput(root, async () => {
    presses += 1;
  });

  await listeners.get('pointerdown')(event('pointerdown', { pointerType: 'mouse', isPrimary: true, button: 0 }));
  assert.equal(presses, 1, 'mouse press is sent on pointerdown');
  button.disabled = false;
  await listeners.get('pointerdown')(event('pointerdown', { pointerType: 'touch', isPrimary: true, button: 0 }));
  assert.equal(presses, 2, 'touch press is sent on pointerdown');
  button.disabled = false;
  await listeners.get('keydown')(event('keydown', { key: 'Enter' }));
  assert.equal(presses, 3, 'keyboard remains supported');
  await listeners.get('keydown')(event('keydown', { key: 'ArrowDown' }));
  assert.equal(presses, 3, 'unrelated keys do not buzz');
  assert.deepEqual(
    carreraRankings(
      [
        { id: 'b', name: 'Bia' },
        { id: 'a', name: 'Ana' }
      ],
      { b: 3 }
    ),
    [
      { id: 'b', name: 'Bia', score: 3 },
      { id: 'a', name: 'Ana', score: 0 }
    ],
    'the scoreboard uses the latest shared scores'
  );
  const lobby = { status: 'lobby', players: [{ id: 'a', name: 'Ana', connected: true }] };
  assert.equal(carreraScreenPhase(lobby), 'lobby');
  const active = { status: 'playing', carrera: { round: 1, status: 'playing' }, round: { playlistNumber: 1, song: null } };
  assert.equal(carreraHasSong(active), true);
  assert.equal(carreraScreenSolution(active), null, 'the TV does not reveal the song while it is playing');
  assert.match(carreraPromptLabel(active), /Cançó en marxa/);
  const won = {
    ...active,
    carrera: { ...active.carrera, status: 'won' },
    round: { playlistNumber: 1, song: { title: 'Track One', artist: 'Artist' } }
  };
  assert.equal(carreraScreenSolution(won).title, 'Track One', 'the TV reveals after the correct answer');

  let release;
  button.disabled = false;
  const stop = bindCarreraBuzzInput(
    root,
    () =>
      new Promise(resolve => {
        release = resolve;
      })
  );
  const pending = listeners.get('pointerdown')(event('pointerdown', { pointerType: 'touch', isPrimary: true, button: 0 }));
  await Promise.resolve();
  await listeners.get('pointerdown')(event('pointerdown', { pointerType: 'touch', isPrimary: true, button: 0 }));
  assert.equal(button.disabled, true, 'the active contact disables the control');
  release();
  await pending;
  stop();
  unbind();
  console.log('Carrera Player input test OK · pointerdown mouse/touch, deduplicació i teclat');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
