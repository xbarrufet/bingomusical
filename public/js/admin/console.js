// Estructura comuna de les consoles d'administració. Cada joc conserva els seus blocs i accions.
import { launchLinkedTv, pairTvDialog } from '/js/screen/pairing.js';
import { api } from '/js/core/api.js';
import { esc } from '/js/core/format.js';
import { homeLogoHtml } from '/js/core/dom.js';

export function adminConsoleFrame({ id, gameTitle, heading = 'Partida en marxa', subtitle = '', infoHtml = '', deviceHtml = '', bodyHtml, adminPc = false, pageClass = '', gameState = 'playing', finishLabel = 'Finalitzar partida' }) {
  return `<main class="admin-page admin-console ${pageClass}" data-game-state="${esc(gameState)}"><header class="admin-head"><div class="admin-brand">${homeLogoHtml({ inGame: true })}<h1>${esc(heading)}</h1></div><p class="admin-game-subtitle">${esc(gameTitle)} · <span class="admin-room-title">Sala ${esc(id)}</span></p>${subtitle ? `<p class="admin-console-subtitle">${esc(subtitle)}</p>` : ''}<div class="admin-heading-actions"><div class="admin-heading-tv-actions">${adminPc ? '<button class="button secondary" id="launch-tv" type="button">Monitor en aquesta pantalla</button>' : ''}<button class="button secondary" id="pair-tv" type="button">Monitor a la SmartTV</button></div><button class="button danger" id="finish-game" type="button">${esc(finishLabel)}</button></div><div class="admin-meta-row">${infoHtml}${deviceHtml}</div></header>${bodyHtml}</main>`;
}

export function adminConsoleSongHtml() {
  return '<div class="current-song screen-reveal admin-screen-song admin-console-current-song"><img class="admin-song-cover" id="admin-current-song-cover" alt="" hidden><div class="admin-console-song-meta"><div class="label">Cançó actual</div><h2 id="admin-current-song-title">Esperant la cançó...</h2><p class="current-song-meta"><span id="admin-current-song-artist"></span></p><span class="admin-console-song-year" id="admin-current-song-year"></span></div><span class="admin-console-song-number" id="admin-current-song-number"></span></div>';
}

export function adminConsoleNextHtml({ reveal = false } = {}) {
  const revealButton = reveal ? '<button class="button secondary admin-console-reveal" id="admin-reveal" type="button" disabled>Revela</button>' : '';
  return `<div class="admin-console-actions ${reveal ? 'has-reveal' : ''}"><button class="button secondary admin-console-pause" id="admin-pause" type="button">⏸ Pausa</button>${revealButton}<button class="button primary draw-button" id="admin-next" type="button">Següent</button></div>`;
}

export function adminConsoleDashboard({ specificHtml = '', asideHtml = '', dashboardClass = 'is-solo', mainClass = '', reveal = false }) {
  return `<div class="admin-dashboard ${dashboardClass}"><section class="panel admin-main ${mainClass}">${adminConsoleSongHtml()}${adminConsoleNextHtml({ reveal })}${specificHtml}</section>${asideHtml}</div>`;
}

export function renderAdminConsoleSong({ title = '', artist = '', year = '', image = '', number = '' } = {}) {
  const cover = document.querySelector('#admin-current-song-cover');
  document.querySelector('#admin-current-song-title').textContent = title || 'Esperant la cançó...';
  document.querySelector('#admin-current-song-artist').textContent = artist || '';
  document.querySelector('#admin-current-song-year').textContent = year || '';
  document.querySelector('#admin-current-song-number').textContent = number === '' || number == null ? '' : String(number);
  cover.hidden = !image;
  if (image) cover.src = image;
  else cover.removeAttribute('src');
  document.querySelector('.admin-console-current-song')?.classList.toggle('has-cover', Boolean(image));
}

export function setAdminConsoleNextDisabled(disabled) {
  const button = document.querySelector('#admin-next');
  if (button) button.disabled = Boolean(disabled);
}

export function setAdminConsolePause({ paused = false, disabled = false } = {}) {
  const button = document.querySelector('#admin-pause');
  if (!button) return;
  button.textContent = paused ? '▶ Play' : '⏸ Pausa';
  button.disabled = Boolean(disabled);
  button.setAttribute('aria-label', paused ? 'Reprendre la cançó' : 'Pausar la cançó');
}

export function setAdminConsoleReveal({ revealed = false, disabled = false } = {}) {
  const button = document.querySelector('#admin-reveal');
  if (!button) return;
  button.disabled = Boolean(disabled || revealed);
  button.textContent = revealed ? 'Revelada ✓' : 'Revela';
}

export function mountAdminConsoleReveal(handler) {
  document.querySelector('#admin-reveal')?.addEventListener('click', event => handler(event.currentTarget, event));
}

export function mountAdminConsoleNext(handler) {
  document.querySelector('#admin-next')?.addEventListener('click', event => handler(event.currentTarget, event));
}

export function mountAdminConsolePause(handler) {
  document.querySelector('#admin-pause')?.addEventListener('click', event => handler(event.currentTarget, event));
}

export function mountDevTestPlayerButton(id, getGame = () => null) {
  const controls = document.querySelector('.admin-heading-tv-actions');
  if (!controls) return;
  api('/api/health').then(({ environment }) => {
    if (environment !== 'development' || !controls.isConnected || controls.querySelector('#add-test-player')) return;
    const button = document.createElement('button');
    button.id = 'add-test-player';
    button.type = 'button';
    button.className = 'button secondary';
    button.textContent = 'Afegir Jugador Test';
    const game = typeof getGame === 'function' ? getGame() : getGame;
    let order = (game?.players || []).reduce((max, player) => Math.max(max, Number(player.name.match(/^Jugador-(\d+)$/i)?.[1]) || 0), 0);
    button.addEventListener('click', () => {
      order += 1;
      const url = new URL('/player', location.origin);
      url.searchParams.set('room', id);
      url.searchParams.set('name', `Jugador-${order}`);
      window.open(url.toString(), '_blank', 'noopener,noreferrer');
      window.focus();
    });
    controls.appendChild(button);
  }).catch(() => {});
}

export function mountAdminConsoleTvControls(id, game = null) {
  document.querySelector('#launch-tv')?.addEventListener('click', event => launchLinkedTv(id, event.currentTarget));
  document.querySelector('#pair-tv')?.addEventListener('click', () => pairTvDialog(id));
  mountDevTestPlayerButton(id, game);
}
