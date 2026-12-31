// Barra de controls de la TV pensada per al comandament.
import { api } from '/js/core/api.js';

// Barra de controls de la TV: pensada per al comandament (fletxes + OK), s'amaga sola per no tapar la lletra.
// `syncOnly`: només l'ajust de la sincronització de la lletra (pantalla TV oberta per l'organitzador, sense token de TV).
// `panel` (Bingo a la TV): els botons s'incrusten a la columna dreta (`actions`) i l'ajust de la lletra sota la zona de la lletra (`sync`), en lloc de la barra flotant.
export function mountTvControls(id, headers, { syncOnly = false, panel = null } = {}) {
  const bar = panel ? panel.actions : document.createElement('div');
  if (!panel) {
    bar.className = 'tv-controls';
    bar.setAttribute('role', 'toolbar');
    bar.setAttribute('aria-label', 'Controls de la partida');
  }
  const actions = syncOnly ? '' : '<button type="button" class="tv-control" id="tv-start" hidden>Començar partida</button><button type="button" class="tv-control" id="tv-play" hidden>Reprodueix</button><button type="button" class="tv-control" id="tv-toggle">Pausa</button><button type="button" class="tv-control" id="tv-reveal">Revela</button><button type="button" class="tv-control" id="tv-draw">Nova cançó</button>';
  const markup = `<div class="tv-controls-msg" id="tv-controls-msg" role="status"></div><div class="tv-controls-row">${actions}<div class="tv-controls-sync" id="tv-sync" hidden><span class="tv-sync-label">Lletra</span><button type="button" class="tv-control tv-control-sm" id="tv-earlier">− 0,5 s</button><b class="tv-sync-offset" id="tv-offset">0,0 s</b><button type="button" class="tv-control tv-control-sm" id="tv-later">+ 0,5 s</button></div></div>`;
  if (panel) {
    bar.insertAdjacentHTML('beforeend', markup);
    panel.sync.appendChild(bar.querySelector('#tv-sync'));
    const style = (selector, classes) => { const el = bar.querySelector(selector); if (el) el.className = classes; };
    style('#tv-toggle', 'button secondary tv-panel-button'); style('#tv-reveal', 'button primary tv-panel-button'); style('#tv-draw', 'button primary tv-start-button tv-panel-button');
  } else { bar.innerHTML = markup; document.body.appendChild(bar); }
  const get = selector => (panel ? document : bar).querySelector(selector);
  const row = bar.querySelector('.tv-controls-row');
  const start = get('#tv-start'); const play = get('#tv-play'); const toggle = get('#tv-toggle'); const reveal = get('#tv-reveal'); const draw = get('#tv-draw'); const message = get('#tv-controls-msg');
  const sync = get('#tv-sync'); const earlier = get('#tv-earlier'); const later = get('#tv-later'); const offsetLabel = get('#tv-offset');
  const buttons = [start, play, toggle, reveal, draw, earlier, later].filter(Boolean);
  const visibleButtons = () => (panel ? [...(panel.extra?.() || []), ...buttons] : buttons).filter(button => button && !button.closest('[hidden]') && (!panel || button.offsetParent !== null));
  let current = null; let busy = false; let hideTimer = null; let lastFocus = 0; let lyricsSynced = false; let karaokeFocused = false; let panelFocused = false;
  const hide = () => {
    if (panel) return;
    bar.classList.add('is-hidden'); if (buttons.includes(document.activeElement)) document.activeElement.blur(); };
  const show = () => { if (panel) return; bar.classList.remove('is-hidden'); clearTimeout(hideTimer); hideTimer = setTimeout(hide, 7000); };
  const setOff = (button, off) => { if (!button) return; button.classList.toggle('is-off', off); button.setAttribute('aria-disabled', off ? 'true' : 'false'); };
  const formatOffset = ms => `${((ms || 0) / 1000).toFixed(1).replace('.', ',')} s`;
  const update = data => {
    current = data;
    // A la sala d'espera només hi ha el botó «Començar partida» de la pantalla; en jugar, el botó gran «Nova cançó» té el focus del comandament.
    if (panel) { { const inLobby = data.status === 'lobby' && data.gameType !== 'discovery'; row.hidden = inLobby; row.style.display = inLobby ? 'none' : ''; } if (data.status === 'playing' && !panelFocused) { panelFocused = true; draw.focus(); } }
    else if (!syncOnly) bar.classList.toggle('is-empty', data.status === 'lobby');
    const started = data.status === 'playing' && data.drawn.length > 0;
    if (toggle) {
      toggle.textContent = data.paused ? 'Reprèn' : 'Pausa';
      draw.textContent = busy === 'draw' ? 'Reproduint…' : 'Nova cançó';
      setOff(toggle, !started); setOff(reveal, !started || data.revealed); setOff(draw, data.status !== 'playing' || data.drawn.length >= data.maxSongs);
      // Karaoke: «Reprodueix» (primera petició de la cua) en lloc de Revela i Nova cançó. Amb la cua buida el servidor respon amb un missatge.
      const karaoke = data.gameType === 'karaoke';
      if (start) start.hidden = true; // l'inici es fa amb el botó gran de la pantalla
      setOff(start, data.status !== 'lobby' || !(data.players || []).some(player => player.connected));
      play.hidden = !karaoke; reveal.hidden = karaoke; draw.hidden = karaoke;
      if (karaoke) { play.textContent = busy === 'play' ? 'Reproduint…' : 'Reprodueix'; setOff(play, data.status !== 'playing'); }
      // Amb el comandament, OK ha de fer sonar la cua: el focus inicial és «Reprodueix», no «Pausa».
      if (karaoke && !karaokeFocused) { karaokeFocused = true; lastFocus = 0; if (!bar.classList.contains('is-hidden') && (buttons.includes(document.activeElement) || document.activeElement === document.body)) play.focus(); }
    }
    // Només té sentit ajustar la sincronització si la lletra de la cançó té temps (la de text pla no en té).
    const lyricsOn = data.status === 'playing' && data.config?.lyrics !== 'off' && lyricsSynced;
    sync.hidden = !lyricsOn;
    if (lyricsOn) offsetLabel.textContent = formatOffset(data.playback?.offsetMs);
    if (syncOnly) bar.classList.toggle('is-empty', !lyricsOn);
  };
  const say = text => { message.textContent = text; if (text) show(); };
  const run = async (name, request, apply) => {
    if (busy || !current) return;
    busy = name; bar.classList.add('is-busy'); say(''); update(current);
    try { apply(await request()); }
    catch (error) { say(error.message); }
    finally { busy = false; bar.classList.remove('is-busy'); if (current) update(current); }
  };
  const post = (path, payload) => api(`/api/games/${id}/${path}`, { method: 'POST', headers: { ...headers, ...(payload ? { 'Content-Type': 'application/json' } : {}) }, ...(payload ? { body: JSON.stringify(payload) } : {}) });
  const nudge = deltaMs => run('sync', () => post('lyrics/offset', { deltaMs }), result => { current = { ...current, playback: { ...(current.playback || {}), offsetMs: result.offsetMs } }; });
  const activate = button => {
    if (button.classList.contains('is-off')) return;
    if (button === toggle) run('toggle', () => post(current?.paused ? 'resume' : 'pause'), update);
    else if (button === start) run('start', () => post('start'), update);
    else if (button === play) run('play', () => post('karaoke/play'), update);
    else if (button === reveal) run('reveal', () => post('reveal'), update);
    else if (button === draw) run('draw', () => post('draw'), update);
    else if (button === earlier) nudge(-500);
    else if (button === later) nudge(500);
  };
  buttons.forEach(button => button.addEventListener('click', () => { show(); activate(button); }));
  document.addEventListener('pointermove', () => { if (!bar.classList.contains('is-empty')) show(); });
  document.addEventListener('keydown', event => {
    if (bar.classList.contains('is-empty')) return;
    const wasHidden = bar.classList.contains('is-hidden');
    show();
    const list = visibleButtons(); if (!list.length) return;
    if (wasHidden) { event.preventDefault(); list[Math.min(lastFocus, list.length - 1)].focus(); return; }
    const index = list.indexOf(document.activeElement);
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      const next = index < 0 ? Math.min(lastFocus, list.length - 1) : (index + (event.key === 'ArrowRight' ? 1 : list.length - 1)) % list.length;
      lastFocus = next; list[next].focus();
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') event.preventDefault();
  });
  if (syncOnly) bar.classList.add('is-empty'); // fins que arribin dades i hi hagi lletra
  if (!panel) { show(); visibleButtons()[0]?.focus(); }
  return { update, setLyricsSynced: value => { lyricsSynced = Boolean(value); if (current) update(current); } };
}
