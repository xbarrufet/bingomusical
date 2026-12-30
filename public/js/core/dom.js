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
    : `<main class="mobile-page"><section class="finished-box">${brand()}<h1 class="mobile-title">Partida<br><span>finalitzada.</span></h1><p>Gràcies per jugar! L’organitzador ha tancat la sala.</p></section></main>`;
}
