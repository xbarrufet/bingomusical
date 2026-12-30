// Control de la partida de Hitster.
import { api, json } from '/js/core/api.js';
import { adminUrl, app, isAdminPc } from '/js/core/env.js';
import { esc, hitsterSolutionHtml } from '/js/core/format.js';
import { poll, state } from '/js/core/state.js';
import { launchLinkedTv, pairTvDialog } from '/js/screen/pairing.js';

export async function hitsterAdminView(id, first) {
  const music = first.gameType === 'hitster-music';
  const custom = first.gameType === 'hitster-custom';
  document.title = `${custom ? 'Hitster Custom' : music ? 'Hitster musical' : 'Hitster BSO'} · Administració`;
  state.game = first;
  app.innerHTML = `<main class="admin-page hitster-admin"><div class="game-head admin-head"><div><div class="eyebrow">Hitster BSO · Sala <span class="room-code">${esc(id)}</span></div><h1>La partida està en joc.</h1><p class="game-playlist">Catàleg Hitster · Basic · ${esc(first.config?.songSeconds || 25)} segons</p></div><div class="host-actions">${isAdminPc ? '<button class="button secondary" id="launch-tv" type="button">Llençar SmartTV</button>' : ''}<button class="button secondary" id="pair-tv" type="button">Vincular TV</button><button class="button danger" id="finish-game" type="button">Finalitzar partida</button></div></div><div class="admin-dashboard"><section class="panel admin-main"><div class="current-song"><div class="label">Pregunta actual</div><div id="hitster-color" class="hitster-color-badge">Preparats?</div><h2 id="hitster-question" aria-live="polite">Prem «Nova pregunta» per començar.</h2><p id="hitster-solution" class="current-song-meta"></p><div id="hitster-countdown" class="hitster-countdown" aria-live="off"></div></div><div class="admin-controls"><button class="button primary" id="hitster-round" type="button">Nova pregunta</button></div><div id="hitster-answers" class="hitster-answers"><span class="empty">Encara no hi ha cap ronda.</span></div></section><aside class="panel admin-participants"><div class="eyebrow">Sala en directe</div><h2>Participants</h2><div id="admin-players" class="participant-list"></div></aside></div></main>`;
  const render = data => {
    state.game = data;
    const round = data.hitster?.round;
    const prepare = data.hitster?.round?.prepare || data.hitster?.prepare;
    const preparing = prepare?.status === 'preparing';
    const prepareFailed = prepare?.status === 'failed';
    const visibleRound = preparing || prepareFailed ? null : round;
    const color = document.querySelector('#hitster-color'); const question = document.querySelector('#hitster-question'); const solution = document.querySelector('#hitster-solution'); const answers = document.querySelector('#hitster-answers'); const button = document.querySelector('#hitster-round');
    color.textContent = visibleRound ? ({ green: 'Verd', pink: 'Rosa', purple: 'Morat', yellow: 'Groc', blue: 'Blau' }[visibleRound.color] || visibleRound.color) : 'Preparats?'; color.className = `hitster-color-badge ${visibleRound?.color || ''}`;
    question.textContent = preparing ? 'Preparant la cançó...' : prepareFailed ? (prepare.message || 'No hi ha cap cançó vàlida.') : visibleRound?.question?.text || 'Prem «Nova pregunta» per començar.';
    const remaining = visibleRound ? Math.max(0, Math.ceil((visibleRound.deadlineAt - Date.now()) / 1000)) : 0; document.querySelector('#hitster-countdown').textContent = visibleRound?.status === 'answering' ? `${remaining} s` : visibleRound ? 'Temps acabat' : '';
    solution.innerHTML = visibleRound?.solution ? hitsterSolutionHtml(visibleRound.solution) : visibleRound?.soundtrack ? `BSO: ${esc(visibleRound.soundtrack.trackTitle)}` : '';
    const pending = (visibleRound?.answers || []).some(answer => (answer.validationStatus || answer.status) === 'pending');
    button.disabled = Boolean(visibleRound?.status === 'answering') || data.status === 'finished' || preparing; button.textContent = data.status === 'finished' ? 'Partida finalitzada' : preparing ? 'Preparant...' : visibleRound && visibleRound.status !== 'answering' ? 'Continua' : 'Nova pregunta';
    answers.innerHTML = visibleRound ? ((visibleRound.answers || []).length ? visibleRound.answers.map(answer => { const status = answer.validationStatus || answer.status; const pending = status === 'pending'; const ok = (answer.validatedCorrect ?? answer.correct) === true; const ledger = data.hitster?.correctColors?.[answer.playerId] || []; const ledgerHasColor = ledger.includes(visibleRound.color); const validationControls = visibleRound.status !== 'answering' ? `<span class="hitster-validation-controls"><button class="button secondary small-button" data-validate-player="${esc(answer.playerId)}" data-validate-correct="true">Correcta</button><button class="button danger small-button" data-validate-player="${esc(answer.playerId)}" data-validate-correct="false">Incorrecta</button></span>` : ''; return `<div class="hitster-answer-row ${ok ? 'is-valid' : ''} ${pending ? 'is-pending' : ''}"><strong>${esc(answer.playerName)}</strong><span>${esc(String(answer.value))}</span><small>Auto: ${answer.automaticCorrect === null ? 'manual' : answer.automaticCorrect ? 'OK' : 'KO'}</small><b class="answer-${esc(status)}">${esc(status)}</b>${validationControls}<button class="button secondary small-button ${ledgerHasColor ? 'feedback-success' : ''}" data-ledger-player="${esc(answer.playerId)}" data-ledger-color="${esc(visibleRound.color)}">${ledgerHasColor ? 'Color encertat ✓' : 'Apuntar color encertat'}</button></div>`; }).join('') : '<span class="empty">Encara no ha contestat ningú.</span>') : `<span class="empty">${preparing ? 'Preparant la cançó...' : prepareFailed ? esc(prepare.message || 'No hi ha cap cançó vàlida.') : 'Encara no hi ha cap ronda.'}</span>`;
    document.querySelector('#admin-players').innerHTML = data.players.map(player => { const answered = Boolean(visibleRound?.answeredPlayerIds?.includes(player.id)); return `<div class="admin-player ${player.connected ? 'is-connected' : ''}"><span class="player-dot ${player.connected ? 'connected' : ''}"></span><strong>${esc(player.name)}</strong><small>${answered ? 'Ha contestat' : 'Pendent'}</small></div>`; }).join('');
  };
  render(first);
  let adminMutationInFlight = false;
  let adminPollInFlight = false;
  let adminViewRevision = 0;
  const refreshAdmin = async () => {
    if (adminMutationInFlight || adminPollInFlight) return;
    adminPollInFlight = true;
    const revision = ++adminViewRevision;
    try {
      const next = await api(`/api/games/${id}`);
      if (revision === adminViewRevision) render(next);
    } catch {}
    finally { adminPollInFlight = false; }
  };
  const runAdminMutation = async request => {
    adminMutationInFlight = true;
    const revision = ++adminViewRevision;
    try {
      const next = await request();
      if (revision === adminViewRevision) render(next);
    } finally {
      adminMutationInFlight = false;
      refreshAdmin();
    }
  };
  document.querySelector('#hitster-answers').addEventListener('click', async event => {
    const validation = event.target.closest('[data-validate-player]');
    if (validation) {
      validation.disabled = true;
      try { await runAdminMutation(() => api(`/api/games/${id}/hitster/resolve`, json({ playerId: validation.dataset.validatePlayer, correct: validation.dataset.validateCorrect === 'true' }))); }
      catch (error) { validation.disabled = false; alert(error.message); }
      return;
    }
    const control = event.target.closest('[data-ledger-player]');
    if (!control) return;
    control.disabled = true;
    try { await runAdminMutation(() => api(`/api/games/${id}/hitster/ledger`, json({ playerId: control.dataset.ledgerPlayer, color: control.dataset.ledgerColor }))); }
    catch (error) { control.disabled = false; alert(error.message); }
  });
  document.querySelector('#launch-tv')?.addEventListener('click', event => launchLinkedTv(id, event.currentTarget));
  document.querySelector('#pair-tv')?.addEventListener('click', () => pairTvDialog(id));
  document.querySelector('#hitster-round').addEventListener('click', async () => { const button = document.querySelector('#hitster-round'); button.disabled = true; button.textContent = custom ? 'Preparant cançó...' : 'Preparant...'; try { await runAdminMutation(() => api(`/api/games/${id}/hitster/round`, { method: 'POST' })); } catch (error) { button.disabled = false; button.textContent = 'Nova pregunta'; alert(error.message); } });
  document.querySelector('#finish-game').addEventListener('click', async () => { try { await api(`/api/games/${id}/close`, { method: 'POST' }); location.href = adminUrl(); } catch (error) { alert(error.message); } });
  poll.timer = setInterval(refreshAdmin, 1000);
}
