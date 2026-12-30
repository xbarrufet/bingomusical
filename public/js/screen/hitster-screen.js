// Pantalla de Hitster: pregunta, compte enrere, jugadors i validació.
import { api, json } from '/js/core/api.js';
import { loadScript, renderFinished } from '/js/core/dom.js';
import { app } from '/js/core/env.js';
import { esc, hitsterSolutionHtml } from '/js/core/format.js';
import { poll } from '/js/core/state.js';

export async function hitsterScreenView(id, tv = null) {
  document.title = 'Hitster BSO · TV';
  let validationBusy = false;
  let joinUrl = '';
  let joinQr = '';
  let joinQrReady = false;
  const canValidate = Boolean(tv);
  const headers = tv ? { 'X-TV-Session': tv.sessionId, 'X-TV-Secret': tv.secret, 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' };
  const command = async (path, body = null) => api(`/api/games/${id}/${path}`, body === null ? { method: 'POST', headers } : { ...json(body), headers: { ...json(body).headers, ...headers } });
  const prepareJoinQr = async () => {
    try {
      const network = await api('/api/network');
      const isLocalhost = ['localhost', '127.0.0.1', '::1'].includes(location.hostname);
      const joinBase = isLocalhost ? network.origin : location.origin;
      joinUrl = `${joinBase}/player?room=${encodeURIComponent(id)}`;
      await loadScript('/vendor/qrcode.js');
      const qr = qrcode(0, 'M'); qr.addData(joinUrl); qr.make();
      joinQr = qr.createSvgTag({ cellSize: 8, margin: 2, scalable: true, alt: 'QR per unir-se a la partida' });
      joinQrReady = true;
    } catch {
      if (!joinUrl) joinUrl = `${location.origin}/player?room=${encodeURIComponent(id)}`;
    }
  };
  const paint = data => { if (data.status === 'finished') return renderFinished('screen'); const round = data.hitster?.round; const prepare = round?.prepare || data.hitster?.prepare; const preparing = prepare?.status === 'preparing'; const prepareFailed = prepare?.status === 'failed'; const visibleRound = preparing || prepareFailed ? null : round; const labels = { green: 'Verd', pink: 'Rosa', purple: 'Morat', yellow: 'Groc', blue: 'Blau' }; const answered = new Set(visibleRound?.answeredPlayerIds || []); document.querySelector('#hitster-tv-color').textContent = visibleRound ? labels[visibleRound.color] : 'Hitster'; document.querySelector('#hitster-tv-question').textContent = preparing ? 'Preparant la cançó...' : prepareFailed ? (prepare.message || 'No hi ha cap cançó vàlida.') : visibleRound?.question?.text || 'Esperant la següent pregunta…'; document.querySelector('#hitster-tv-countdown').textContent = visibleRound?.status === 'answering' ? `${Math.max(0, Math.ceil((visibleRound.deadlineAt - Date.now()) / 1000))} s` : visibleRound ? 'Respostes revelades' : ''; document.querySelector('#hitster-tv-join').innerHTML = data.status === 'lobby' && joinUrl ? `<div class="screen-qr-head"><div class="eyebrow">Uneix-te a la partida</div>${joinQr ? `<div class="screen-qr-code">${joinQr}</div>` : ''}<strong>Escaneja per triar el teu nom</strong><div class="join-url">${esc(joinUrl)}</div><div class="screen-room-code">Codi de sala <b>${esc(id)}</b></div></div>` : ''; document.querySelector('#hitster-tv-players').innerHTML = data.players.map(player => { const answer = visibleRound?.answers?.find(item => item.playerId === player.id); const status = answer?.validationStatus || answer?.status; const pending = status === 'pending'; const ledger = data.hitster?.correctColors?.[player.id] || []; const colors = ['green', 'pink', 'purple', 'yellow', 'blue'].map(color => `<span class="screen-color-count ${ledger.includes(color) ? 'is-correct' : ''}">${labels[color]} ${ledger.includes(color) ? '1' : '0'}</span>`).join(''); const validationControls = canValidate && visibleRound?.status !== 'answering' ? `<span class="screen-validation-controls"><button class="button secondary small-button" data-screen-validate-player="${esc(player.id)}" data-screen-validate-correct="true">OK</button><button class="button danger small-button" data-screen-validate-player="${esc(player.id)}" data-screen-validate-correct="false">No</button></span>` : ''; return `<div class="screen-player ${answered.has(player.id) ? 'is-answered' : ''} ${ledger.includes(visibleRound?.color) ? 'is-valid' : ''} ${pending ? 'is-pending' : ''}"><span class="player-dot ${player.connected ? 'connected' : ''}></span><strong>${esc(player.name)}</strong><span class="screen-answer">${answer ? (visibleRound.status === 'answering' ? 'Ha contestat' : esc(String(answer.value))) : 'Pendent'}</span>${visibleRound && visibleRound.status !== 'answering' && answer ? `<small class="screen-answer-status answer-${esc(status)}">${esc(status)}</small>` : ''}<span class="screen-colors">${colors}</span>${validationControls}</div>`; }).join(''); const solution = document.querySelector('#hitster-tv-solution'); solution.innerHTML = visibleRound?.solution ? hitsterSolutionHtml(visibleRound.solution) : prepareFailed ? esc(prepare.message || 'No s’ha pogut preparar la cançó.') : ''; const next = document.querySelector('#hitster-tv-next'); if (next) { next.disabled = Boolean(visibleRound?.status === 'answering') || data.status === 'finished' || preparing; next.textContent = data.status === 'finished' ? 'Partida finalitzada' : preparing ? 'Preparant...' : visibleRound && visibleRound.status !== 'answering' ? 'Continua' : 'Nova pregunta'; } };
  app.innerHTML = `<main class="screen-page hitster-screen-page"><section class="screen-layout"><div class="screen-status"><div class="screen-reveal"><span id="hitster-tv-color">Hitster BSO</span><b id="hitster-tv-question">Esperant la següent pregunta…</b><strong id="hitster-tv-countdown"></strong><small id="hitster-tv-solution"></small></div></div><div class="screen-qr"><div id="hitster-tv-join"></div><div class="screen-players-zone"><div class="eyebrow">Jugadors connectats</div><div class="screen-players" id="hitster-tv-players"></div></div>${tv ? '<div class="screen-controls"><button class="button primary" id="hitster-tv-next">Nova pregunta</button></div>' : ''}</div></section></main>`;
  document.querySelector('#hitster-tv-players').addEventListener('click', async event => { const control = event.target.closest('[data-screen-validate-player]'); if (!control) return; validationBusy = true; control.disabled = true; try { paint(await command('hitster/resolve', { playerId: control.dataset.screenValidatePlayer, correct: control.dataset.screenValidateCorrect === 'true' })); } catch (error) { control.disabled = false; alert(error.message); } finally { validationBusy = false; } });
  document.querySelector('#hitster-tv-next')?.addEventListener('click', async () => { try { paint(await command('hitster/round')); } catch (error) { alert(error.message); } });
  const refresh = async () => { try { const data = await api(`/api/games/${id}?view=screen`); if (data.status === 'lobby' && (!joinUrl || !joinQrReady)) await prepareJoinQr(); if (!validationBusy) paint(data); } catch {} }; await refresh(); poll.timer = setInterval(refresh, 1000);
}
