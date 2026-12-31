// Helpers de DOM compartits entre vistes: càrrega de scripts, indicador de càrrega, feedback de botons.
import { app, homeUrl } from '/js/core/env.js';
import { poll } from '/js/core/state.js';

const scriptLoads = new Map();

export const loadScript = src => { if (!scriptLoads.has(src)) scriptLoads.set(src, new Promise((resolve, reject) => { const script = document.createElement('script'); script.src = src; script.onload = resolve; script.onerror = () => { scriptLoads.delete(src); reject(new Error('No s’ha pogut carregar el component necessari')); }; document.head.appendChild(script); })); return scriptLoads.get(src); };

export const showLoading = (text = 'Carregant...') => { let overlay = document.querySelector('#loading-overlay'); if (!overlay) { overlay = document.createElement('div'); overlay.id = 'loading-overlay'; overlay.className = 'loading-overlay'; overlay.setAttribute('role', 'status'); overlay.setAttribute('aria-live', 'polite'); overlay.innerHTML = '<div class="loading-box"><i class="loading-spinner" aria-hidden="true"></i><span class="loading-text"></span></div>'; document.body.appendChild(overlay); } overlay.querySelector('.loading-text').textContent = text; };

export const hideLoading = () => document.querySelector('#loading-overlay')?.remove();

export const setButtonFeedback = (button, state, text) => { if (!button) return; button.dataset.feedbackState = state; if (text) button.dataset.idleText ||= button.textContent; button.textContent = text || button.dataset.idleText || button.textContent; button.classList.toggle('feedback-loading', state === 'pending'); button.classList.toggle('feedback-success', state === 'success'); button.classList.toggle('feedback-error', state === 'error'); button.disabled = state === 'pending'; };

export const liveMessage = (selector, message, kind = '') => { const el = document.querySelector(selector); if (!el) return; el.textContent = message || ''; el.className = `form-hint live-message${kind ? ` is-${kind}` : ''}`; };

export function brand() { return `<a class="brand" href="${homeUrl}"><span class="brand-mark">♫</span><span>Bingo <em>Musical</em></span></a>`; }

export function renderFinished(mode = 'player') {
  if (poll.timer) clearInterval(poll.timer);
  app.innerHTML = mode === 'screen'
    ? '<main class="screen-page"><section class="finished-box"><div class="eyebrow">Bingo Musical</div><h1>Partida finalitzada</h1><p>Gràcies per jugar!</p></section></main>'
    : `<main class="mobile-page"><section class="finished-box"><a class="finished-logo" href="${homeUrl}"><img class="join-logo" src="/imgs/bingo_logo_icon.png" alt="Bingo Musical" /></a><h1 class="mobile-title">Partida<br><span>finalitzada.</span></h1><p>Gràcies per jugar! L’organitzador ha tancat la sala.</p></section></main>`;
}

// Botó «Exit» del jugador: oblida la sala (sessionStorage) i torna a l'entrada, per poder sortir d'una partida penjada.
export const exitButton = () => '<button class="button secondary exit-room" type="button" data-exit-room>Surt de la sala</button>';
document.addEventListener('click', event => {
  if (!event.target.closest?.('[data-exit-room]')) return;
  if (!confirm('Vols sortir de la partida?')) return;
  if (poll.timer) clearInterval(poll.timer);
  Object.keys(sessionStorage).filter(key => key.startsWith('bingo-player-') || key.startsWith('bingo-token-') || key === 'bingo-active-room').forEach(key => sessionStorage.removeItem(key));
  location.href = homeUrl;
});

// Logo que porta a l'inici. Si hi ha una partida en marxa (`inGame`), avisa abans de sortir: s'hi pot tornar des de l'inici.
export const homeLogoHtml = ({ inGame = false } = {}) => `<a class="home-logo-link" href="${homeUrl}" data-home-logo data-in-game="${inGame}" aria-label="Torna a l’inici"><img src="/imgs/bingo_logo_icon.png" alt="Bingo Musical" /></a>`;
document.addEventListener('click', event => {
  const link = event.target.closest?.('[data-home-logo]');
  if (!link) return;
  const inGame = link.dataset.inGame === 'true' && document.querySelector('.admin-page')?.dataset.gameState !== 'finished';
  if (inGame && !window.confirm('Hi ha una partida en marxa. Pots tornar-hi des de l’inici. Vols sortir d’aquesta pantalla?')) event.preventDefault();
});
