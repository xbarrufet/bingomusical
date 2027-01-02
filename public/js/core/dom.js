// Helpers de DOM compartits entre vistes: càrrega de scripts, indicador de càrrega, feedback de botons.
import { app, homeUrl } from '/js/core/env.js';
import { poll } from '/js/core/state.js';
import { esc } from '/js/core/format.js';

const scriptLoads = new Map();

export const loadScript = src => { if (!scriptLoads.has(src)) scriptLoads.set(src, new Promise((resolve, reject) => { const script = document.createElement('script'); script.src = src; script.onload = resolve; script.onerror = () => { scriptLoads.delete(src); reject(new Error('No s’ha pogut carregar el component necessari')); }; document.head.appendChild(script); })); return scriptLoads.get(src); };

export const showLoading = (text = 'Carregant...') => { let overlay = document.querySelector('#loading-overlay'); if (!overlay) { overlay = document.createElement('div'); overlay.id = 'loading-overlay'; overlay.className = 'loading-overlay'; overlay.setAttribute('role', 'status'); overlay.setAttribute('aria-live', 'polite'); overlay.innerHTML = '<div class="loading-box"><i class="loading-spinner" aria-hidden="true"></i><span class="loading-text"></span></div>'; document.body.appendChild(overlay); } overlay.querySelector('.loading-text').textContent = text; };

export const hideLoading = () => document.querySelector('#loading-overlay')?.remove();

export const setButtonFeedback = (button, state, text) => { if (!button) return; button.dataset.feedbackState = state; if (text) button.dataset.idleText ||= button.textContent; button.textContent = text || button.dataset.idleText || button.textContent; button.classList.toggle('feedback-loading', state === 'pending'); button.classList.toggle('feedback-success', state === 'success'); button.classList.toggle('feedback-error', state === 'error'); button.disabled = state === 'pending'; };

export const liveMessage = (selector, message, kind = '') => { const el = document.querySelector(selector); if (!el) return; el.textContent = message || ''; el.className = `form-hint live-message${kind ? ` is-${kind}` : ''}`; };

export function chooseFinalWinner(players) {
  return new Promise(resolve => {
    const dialog = document.createElement('dialog');
    dialog.className = 'finish-winner-dialog';
    dialog.setAttribute('aria-labelledby', 'finish-winner-title');
    dialog.innerHTML = `<form><h2 id="finish-winner-title">Finalitzar partida</h2><p>Tria qui és el guanyador. Jugadors i SmartTV veuran els resultats.</p><label for="finish-winner-player">Guanyador</label><select id="finish-winner-player" name="winnerPlayerId" required autofocus><option value="">Selecciona un jugador</option>${players.map(player => `<option value="${esc(player.id)}">${esc(player.name)}</option>`).join('')}</select><div class="finish-winner-actions"><button class="button secondary" type="button" data-cancel>Cancel·lar</button><button class="button danger" type="submit" data-confirm disabled>Finalitzar partida</button></div></form>`;
    const select = dialog.querySelector('select');
    const confirmButton = dialog.querySelector('[data-confirm]');
    dialog.addEventListener('close', () => {
      resolve(dialog.returnValue === 'confirm' ? select.value : null);
      dialog.remove();
    }, { once: true });
    select.addEventListener('change', () => { confirmButton.disabled = !select.value; });
    dialog.querySelector('[data-cancel]').addEventListener('click', () => dialog.close('cancel'));
    dialog.querySelector('form').addEventListener('submit', event => {
      event.preventDefault();
      if (select.value) dialog.close('confirm');
    });
    document.body.appendChild(dialog);
    dialog.showModal();
    select.focus();
  });
}

export function brand() { return `<a class="brand" href="${homeUrl}"><span class="brand-mark">♫</span><span>Bingo <em>Musical</em></span></a>`; }

const finalRowsHtml = (results, compact = false) => {
  const players = results?.players || [];
  if (!players.length) return '<p class="final-results-empty">Encara no hi ha resultats per mostrar.</p>';
  const hasScores = players.some(player => Number.isFinite(Number(player.score)));
  const unit = results?.gameType === 'carrera' ? 'punts' : results?.gameType === 'bingo' ? 'caselles' : 'encerts';
  const winners = new Set(results?.winners || []);
  return `<ol class="final-results-list">${players.map((player, index) => `<li class="${winners.has(player.playerId) ? 'is-winner' : ''}"><span class="final-results-rank">${index + 1}</span><strong>${esc(player.name)}</strong>${hasScores ? `<b>${esc(player.score)} ${unit}</b>` : ''}</li>`).join('')}</ol>`;
};

const finalConfettiHtml = () => `<div class="final-confetti" aria-hidden="true">${Array.from({ length: 72 }, (_, index) => `<i style="--i:${index};--x:${(index * 37) % 100};--d:${(index % 9) * -0.23}s"></i>`).join('')}</div>`;

export function renderAdminFinalResults(results) {
  const title = document.querySelector('.admin-head h1');
  if (title) title.textContent = 'Partida finalitzada';
  const dashboard = document.querySelector('.admin-dashboard');
  if (dashboard) dashboard.outerHTML = `<section class="panel final-results-admin"><div class="eyebrow">Resultats</div><h2>Classificació final</h2>${finalRowsHtml(results, true)}</section>`;
  const finish = document.querySelector('#finish-game');
  if (finish) {
    finish.dataset.finished = 'true';
    finish.className = 'button primary admin-next-game';
    finish.textContent = 'Nova partida';
    finish.disabled = false;
  }
}

export function renderFinished(mode = 'player', finalResults = null, playerOutcome = null) {
  if (poll.timer) clearInterval(poll.timer);
  const isWinner = playerOutcome === 'winner';
  app.innerHTML = mode === 'screen'
    ? `<main class="screen-page finished-screen">${finalConfettiHtml()}<section class="finished-layout"><div class="finished-main"><div class="eyebrow">Bingo Musical</div><h1>Partida finalitzada</h1>${finalResults?.winners?.length ? `<p class="finished-winner">Guanyador${finalResults.winners.length > 1 ? 's' : ''}: ${finalResults.players.filter(player => finalResults.winners.includes(player.playerId)).map(player => esc(player.name)).join(', ')}!</p>` : '<p class="finished-winner">Gràcies per jugar!</p>'}<a class="button primary finished-new-game" href="/smarttv?new=1">Nova partida</a></div><aside class="finished-ranking"><div class="eyebrow">Resultats</div><h2>Classificació</h2>${finalRowsHtml(finalResults)}</aside></section></main>`
    : `<main class="mobile-page player-finished-page ${isWinner ? 'is-winner' : ''}">${isWinner ? finalConfettiHtml() : ''}<section class="finished-box"><a class="finished-logo" href="${homeUrl}" aria-label="Torna a buscar una sala"><img class="join-logo" src="/imgs/bingo_logo_icon.png" alt="Bingo Musical" /></a><h1 class="mobile-title">Partida<br><span>finalitzada.</span></h1>${isWinner ? '<p class="player-finished-congratulations">Felicitats, has guanyat !!!!</p>' : '<p>Gràcies per jugar! L’organitzador ha tancat la sala.</p>'}${finalResults?.gameType === 'carrera' ? `<section class="panel carrera-score-panel player-finished-ranking"><div class="eyebrow">Classificació final</div>${finalRowsHtml(finalResults)}</section>` : ''}</section></main>`;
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
