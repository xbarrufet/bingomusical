// Controls de la TV pensats per al comandament (fletxes + OK).
//  - Mode `panel` (Bingo, Descobriment, Hitster): els botons s'incrusten a la columna dreta, l'ajust de la lletra sota la zona de lletra
//    i el botó d'inici és el botó gran de la sala d'espera. Cada joc aporta el seu `profile` (accions, etiquetes i estats).
//  - Mode barra (Karaoke): barra flotant que s'amaga sola per no tapar la lletra.
//  - `syncOnly`: només l'ajust de la sincronització de la lletra (pantalla TV oberta per l'organitzador, sense token de TV).
import { api } from '/js/core/api.js';
import { isKaraoke } from '/js/core/games.js';

const HIDE_AFTER_MS = 7000;

const BUTTONS_HTML = `
  <button type="button" class="tv-control" id="tv-play" hidden>Reprodueix</button>
  <button type="button" class="tv-control" id="tv-toggle">Pausa</button>
  <button type="button" class="tv-control" id="tv-reveal">Revela</button>
  <button type="button" class="tv-control" id="tv-draw">Nova cançó</button>`;

const SYNC_HTML = `
  <div class="tv-controls-sync" id="tv-sync" hidden>
    <span class="tv-sync-label">Lletra</span>
    <button type="button" class="tv-control tv-control-sm" id="tv-earlier">− 0,5 s</button>
    <b class="tv-sync-offset" id="tv-offset">0,0 s</b>
    <button type="button" class="tv-control tv-control-sm" id="tv-later">+ 0,5 s</button>
  </div>`;

// Accions del Bingo i Descobriment (i valors per defecte): cada acció és un endpoint de `/api/games/:id/`.
export const classicActions = { start: 'start', pause: 'pause', resume: 'resume', reveal: 'reveal', next: 'draw', play: 'karaoke/play' };

export const isLobby = data => data.status === 'lobby';

// Estat dels botons del Bingo/Descobriment i Karaoke: etiqueta, si estan inactius i si s'amaguen.
export function classicControlState(data) {
  const started = data.status === 'playing' && data.drawn.length > 0;
  const karaoke = isKaraoke(data);
  return {
    toggle: { label: data.paused ? 'Reprèn' : 'Pausa', off: !started },
    reveal: { off: !started || data.revealed, hidden: karaoke },
    next: {
      label: 'Nova cançó',
      busyLabel: 'Reproduint…',
      off: data.status !== 'playing' || data.drawn.length >= data.maxSongs,
      hidden: karaoke
    },
    play: { label: 'Reprodueix', busyLabel: 'Reproduint…', off: data.status !== 'playing', hidden: !karaoke }
  };
}

const classicProfile = { actions: classicActions, phase: data => (isLobby(data) ? 'lobby' : 'playing'), controlState: classicControlState };

const formatOffset = ms => `${((ms || 0) / 1000).toFixed(1).replace('.', ',')} s`;
const setOff = (button, off) => {
  if (!button) return;
  button.classList.toggle('is-off', off);
  button.setAttribute('aria-disabled', off ? 'true' : 'false');
};

export function mountTvControls(id, headers, { syncOnly = false, panel = null, profile = classicProfile } = {}) {
  const actions = { ...classicActions, ...profile.actions };
  const bar = panel ? panel.actions : document.createElement('div');
  const markup = `
    <div class="tv-controls-msg" id="tv-controls-msg" role="status"></div>
    <div class="tv-controls-row">${syncOnly ? '' : BUTTONS_HTML}${SYNC_HTML}</div>`;
  if (panel) {
    bar.insertAdjacentHTML('beforeend', markup);
    panel.sync.appendChild(bar.querySelector('#tv-sync'));
    const panelClass = { '#tv-toggle': 'button secondary', '#tv-reveal': 'button primary', '#tv-draw': 'button primary tv-start-button' };
    Object.entries(panelClass).forEach(([selector, classes]) => {
      const el = bar.querySelector(selector);
      if (el) el.className = `${classes} tv-panel-button`;
    });
    bar.querySelector('#tv-play')?.remove();
  } else {
    bar.className = 'tv-controls';
    bar.setAttribute('role', 'toolbar');
    bar.setAttribute('aria-label', 'Controls de la partida');
    bar.innerHTML = markup;
    document.body.appendChild(bar);
  }

  const get = selector => (panel ? document : bar).querySelector(selector);
  const row = bar.querySelector('.tv-controls-row');
  const message = get('#tv-controls-msg');
  const start = panel?.start || null;
  const named = { toggle: get('#tv-toggle'), reveal: get('#tv-reveal'), next: get('#tv-draw'), play: get('#tv-play') };
  const sync = get('#tv-sync');
  const earlier = get('#tv-earlier');
  const later = get('#tv-later');
  const offsetLabel = get('#tv-offset');
  const buttons = [...Object.values(named), earlier, later].filter(Boolean);
  const visibleButtons = () =>
    [start, ...buttons].filter(button => button && !button.closest('[hidden]') && (!panel || button.offsetParent !== null));

  let current = null;
  let busy = false;
  let hideTimer = null;
  let lastFocus = 0;
  let lyricsSynced = false;
  let focusedOnce = false;
  let startFocused = false;

  const hide = () => {
    if (panel) return;
    bar.classList.add('is-hidden');
    if (buttons.includes(document.activeElement)) document.activeElement.blur();
  };
  const show = () => {
    if (panel) return;
    bar.classList.remove('is-hidden');
    clearTimeout(hideTimer);
    hideTimer = setTimeout(hide, HIDE_AFTER_MS);
  };

  const applyState = (name, state) => {
    const button = named[name];
    if (!button || !state) return;
    const label = busy === name && state.busyLabel ? state.busyLabel : state.label;
    if (label) button.textContent = label;
    button.hidden = Boolean(state.hidden);
    setOff(button, Boolean(state.off));
  };

  // Botó gran d'inici de la sala d'espera.
  const updateStart = data => {
    if (!start) return;
    const state = profile.start(data);
    const lobby = profile.phase(data) === 'lobby';
    start.textContent = busy === 'start' ? 'Iniciant…' : state.label;
    start.disabled = busy === 'start' || state.off;
    if (lobby && !state.off && !startFocused) {
      startFocused = true;
      start.focus();
    }
  };

  const updatePanel = data => {
    const lobby = profile.phase(data) === 'lobby';
    row.hidden = lobby;
    row.style.display = lobby ? 'none' : '';
    if (!lobby && !focusedOnce && data.status === 'playing') {
      focusedOnce = true;
      named[profile.primary?.(data) || 'next'].focus();
    }
  };

  const updateBar = data => {
    if (!syncOnly) bar.classList.toggle('is-empty', isLobby(data));
  };

  // Amb el comandament, OK ha de fer sonar la cua de Karaoke: el focus inicial és «Reprodueix», no «Pausa».
  const focusKaraokePlay = data => {
    if (panel || !isKaraoke(data) || focusedOnce) return;
    focusedOnce = true;
    lastFocus = 0;
    const free = buttons.includes(document.activeElement) || document.activeElement === document.body;
    if (!bar.classList.contains('is-hidden') && free) named.play.focus();
  };

  const update = data => {
    current = data;
    if (panel) updatePanel(data);
    else updateBar(data);
    if (!syncOnly) {
      const state = profile.controlState(data);
      Object.keys(named).forEach(name => applyState(name, state[name]));
      focusKaraokePlay(data);
    }
    updateStart(data);
    // Només té sentit ajustar la sincronització si la lletra de la cançó té temps (la de text pla no en té).
    const lyricsOn = data.status === 'playing' && data.config?.lyrics !== 'off' && lyricsSynced;
    sync.hidden = !lyricsOn;
    if (lyricsOn) offsetLabel.textContent = formatOffset(data.playback?.offsetMs);
    if (syncOnly) bar.classList.toggle('is-empty', !lyricsOn);
  };

  const say = text => {
    message.textContent = text;
    if (text) show();
  };

  const run = async (name, request, apply) => {
    if (busy || !current) return;
    busy = name;
    bar.classList.add('is-busy');
    say('');
    update(current);
    try {
      apply(await request());
    } catch (error) {
      say(error.message);
    } finally {
      busy = false;
      bar.classList.remove('is-busy');
      if (current) update(current);
    }
  };

  const post = (path, payload) =>
    api(`/api/games/${id}/${path}`, {
      method: 'POST',
      headers: { ...headers, ...(payload ? { 'Content-Type': 'application/json' } : {}) },
      ...(payload ? { body: JSON.stringify(payload) } : {})
    });

  const nudge = deltaMs =>
    run(
      'sync',
      () => post('lyrics/offset', { deltaMs }),
      result => {
        current = { ...current, playback: { ...(current.playback || {}), offsetMs: result.offsetMs } };
      }
    );

  const activate = button => {
    if (button.classList.contains('is-off')) return;
    if (button === earlier) return nudge(-500);
    if (button === later) return nudge(500);
    const name = Object.keys(named).find(key => named[key] === button);
    if (name === 'toggle') return run(name, () => post(current?.paused ? actions.resume : actions.pause), update);
    if (name) return run(name, () => post(actions[name]), update);
  };

  buttons.forEach(button =>
    button.addEventListener('click', () => {
      show();
      activate(button);
    })
  );
  start?.addEventListener('click', () => run('start', () => post(actions.start), update));

  document.addEventListener('pointermove', () => {
    if (!bar.classList.contains('is-empty')) show();
  });
  document.addEventListener('keydown', event => {
    if (bar.classList.contains('is-empty')) return;
    const wasHidden = bar.classList.contains('is-hidden');
    show();
    const list = visibleButtons();
    if (!list.length) return;
    if (wasHidden) {
      event.preventDefault();
      list[Math.min(lastFocus, list.length - 1)].focus();
      return;
    }
    const index = list.indexOf(document.activeElement);
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      const step = event.key === 'ArrowRight' ? 1 : list.length - 1;
      const next = index < 0 ? Math.min(lastFocus, list.length - 1) : (index + step) % list.length;
      lastFocus = next;
      list[next].focus();
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') event.preventDefault();
  });

  if (syncOnly) bar.classList.add('is-empty'); // fins que arribin dades i hi hagi lletra
  if (!panel) {
    show();
    visibleButtons()[0]?.focus();
  }
  return {
    update,
    setLyricsSynced: value => {
      lyricsSynced = Boolean(value);
      if (current) update(current);
    }
  };
}
