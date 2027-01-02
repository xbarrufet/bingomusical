// Vista del jugador a Hitster: taulell 5×5, preguntes i resposta.
import { api, json } from '/js/core/api.js';
import { exitButton, renderFinished } from '/js/core/dom.js';
import { app } from '/js/core/env.js';
import { esc, hitsterRoundOf } from '/js/core/format.js';
import { poll, state } from '/js/core/state.js';

export function renderHitsterPlayer(id) {
  const joinToken = sessionStorage.getItem(`bingo-token-${id}`);
  let paintedRound = null;
  let winNoticeDismissed = false;
  const labels = { green: 'Verd', pink: 'Rosa', purple: 'Morat', yellow: 'Groc', blue: 'Blau' };
  const hasHitsterLine = cells => {
    const marked = new Set(cells.filter(cell => cell.marked && !cell.empty).map(cell => `${cell.row}:${cell.column}`));
    const lines = [
      [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]], [[1, 0], [1, 1], [1, 2], [1, 3], [1, 4]],
      [[2, 0], [2, 1], [2, 2], [2, 3], [2, 4]], [[3, 0], [3, 1], [3, 2], [3, 3], [3, 4]],
      [[4, 0], [4, 1], [4, 2], [4, 3], [4, 4]], [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]],
      [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1]], [[0, 2], [1, 2], [2, 2], [3, 2], [4, 2]],
      [[0, 3], [1, 3], [2, 3], [3, 3], [4, 3]], [[0, 4], [1, 4], [2, 4], [3, 4], [4, 4]],
      [[0, 0], [1, 1], [2, 2], [3, 3], [4, 4]], [[0, 4], [1, 3], [2, 2], [3, 1], [4, 0]]
    ];
    return lines.some(line => line.every(([row, column]) => marked.has(`${row}:${column}`)));
  };
  const syncWinNotice = () => {
    const status = document.querySelector('#hitster-player-status');
    if (!status) return;
    const hasLine = hasHitsterLine(state.card?.cells || []);
    if (!hasLine) {
      winNoticeDismissed = false;
      status.replaceChildren();
      return;
    }
    if (winNoticeDismissed || status.querySelector('.hitster-win-toast')) return;
    status.innerHTML = '<div class="hitster-win-celebration" role="status" aria-live="polite"><div class="hitster-win-confetti" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div><div class="hitster-win-toast"><span class="hitster-win-sparkles" aria-hidden="true">✨ 🎉 ✨</span><strong>HAS GUANYAT!!!</strong><button class="hitster-win-close" type="button" aria-label="Tanca el missatge">×</button></div></div>';
    status.querySelector('.hitster-win-close').addEventListener('click', () => {
      winNoticeDismissed = true;
      status.replaceChildren();
    });
  };
  const paint = () => {
    const round = hitsterRoundOf(state.game);
    const currentKey = `${round?.id || 'none'}:${round?.status || ''}:${round?.validationConfirmedAt || ''}:${round?.myAnswer?.status || ''}:${round?.myAnswer?.validatedCorrect ?? ''}`;
    if (currentKey === paintedRound && document.querySelector('#hitster-player-countdown')) {
      const current = document.querySelector('#hitster-player-countdown');
      if (round?.status === 'answering') current.textContent = `${Math.max(0, Math.ceil((round.deadlineAt - (round.timerPausedAt || Date.now())) / 1000))} s${state.game.paused ? ' · Pausat' : ''}`;
      return;
    }
    paintedRound = currentKey;
    const controls = !round ? '<p class="notice">Espera que l’organitzador iniciï una pregunta.</p>' : round.status === 'answering' && !round.myAnswer ? (() => {
      const question = round.question || {};
      if (question.type === 'media_type') return '<div class="hitster-options"><label><input type="radio" name="hitster-answer" value="movie"> Pel·lícula</label><label><input type="radio" name="hitster-answer" value="series"> Sèrie</label></div>';
      if (question.type === 'artist_type') return '<div class="hitster-options"><label><input type="radio" name="hitster-answer" value="artista"> Persona sola</label><label><input type="radio" name="hitster-answer" value="grupo"> Grup</label></div>';
      if (question.type === 'before_after_2000') return '<div class="hitster-options"><label><input type="radio" name="hitster-answer" value="before"> Sí</label><label><input type="radio" name="hitster-answer" value="after"> No</label></div>';
      if (question.type === 'decade') {
        const currentYear = new Date().getFullYear();
        const currentDecade = Math.floor(currentYear / 10) * 10;
        const decades = (question.options || []).map(Number).filter(decade => Number.isInteger(decade) && decade <= currentDecade);
        return `<select id="hitster-answer" class="hitster-answer-input hitster-full-control"><option value="">Tria una dècada</option>${decades.map(decade => { const label = decade < 2000 ? `Anys ${String(decade).slice(-2)}` : `Anys ${decade}`; const lastYear = Math.min(decade + 9, currentYear); return `<option value="${decade}">${label} (${decade}–${lastYear})</option>`; }).join('')}</select>`;
      }
      const inputAttrs = question.type === 'release_year' ? 'type="text" inputmode="numeric" pattern="[0-9]{4}" maxlength="4"' : question.type === 'release_year_margin' ? 'type="text" inputmode="numeric" pattern="[0-9]+" maxlength="4"' : 'type="text"';
      const placeholder = question.type === 'director' ? 'Nom del director' : question.type === 'actor' ? "Nom d'un actor" : question.type === 'actor_character' ? 'Actor o personatge' : question.type === 'release_year' || question.type === 'release_year_margin' || question.type === 'year' ? 'AAAA' : 'Títol';
      return `<input id="hitster-answer" class="hitster-answer-input hitster-full-control" ${inputAttrs} placeholder="${placeholder}" />`;
    })() + '<button class="button primary hitster-submit" id="hitster-submit" type="button">Enviar resposta</button>' : `<p class="notice">Resposta enviada: <strong>${esc(String(round.myAnswer?.validationStatus || round.myAnswer?.status || 'pendent'))}</strong>${round.validationConfirmedAt ? ' · Ronda validada' : ''}</p>`;
    const cells = state.card?.cells || [];
    const canMark = state.game.status === 'playing';
    app.innerHTML = `<main class="mobile-page card-page hitster-player-page"><section class="card-sheet hitster-card-sheet"><div class="bingo-grid" id="hitster-player-grid">${cells.map(cell => `<button type="button" class="cell hitster-cell ${cell.color} ${cell.marked ? 'marked' : ''}" data-hitster-cell="${esc(cell.id)}" aria-label="Casella ${esc(labels[cell.color])}" aria-pressed="${cell.marked ? 'true' : 'false'}" ${!canMark ? 'disabled' : ''}></button>`).join('')}<span class="hitster-countdown-overlay" id="hitster-player-countdown">${round?.status === 'answering' ? `${Math.max(0, Math.ceil((round.deadlineAt - (round.timerPausedAt || Date.now())) / 1000))} s${state.game.paused ? ' · Pausat' : ''}` : round ? 'Cançó revelada' : ''}</span></div></section><section class="panel hitster-round-panel"><div class="hitster-question-head"><div class="hitster-color-badge ${round?.color || ''}">${round ? esc(labels[round.color] || round.color) : 'Preparats?'}</div><h2>${esc(round?.question?.text || 'Espera la següent pregunta')}</h2></div>${controls}</section><div id="hitster-player-status" class="form-hint" aria-live="polite"></div>${exitButton()}</main>`;
    const submit = document.querySelector('#hitster-submit');
    submit?.addEventListener('click', async () => { const selected = document.querySelector('input[name="hitster-answer"]:checked')?.value || document.querySelector('#hitster-answer')?.value; if (!selected) return; submit.disabled = true; try { const result = await api(`/api/games/${id}/hitster/answer`, json({ playerId: state.player.id, joinToken, value: selected })); state.game = result.game; paintedRound = null; paint(); } catch (error) { submit.disabled = false; document.querySelector('#hitster-player-status').textContent = error.message; } });
    document.querySelectorAll('[data-hitster-cell]').forEach(cell => cell.addEventListener('click', () => {
      const local = state.card.cells.find(item => item.id === cell.dataset.hitsterCell);
      if (!local || local.empty) return;
      local.marked = !local.marked;
      cell.classList.toggle('marked', local.marked);
      cell.setAttribute('aria-pressed', local.marked ? 'true' : 'false');
      syncWinNotice();
    }));
    syncWinNotice();
  };
  paint();
  poll.timer = setInterval(async () => { try { const next = await api(`/api/games/${id}?view=player&playerId=${encodeURIComponent(state.player.id)}`); state.game = next; if (next.status === 'finished') return renderFinished('player', next.finalResults, next.playerOutcome); paint(); await api(`/api/games/${id}/heartbeat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ playerId: state.player.id, joinToken }) }); } catch {} }, 1000);
}
