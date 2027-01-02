import { api, json } from '/js/core/api.js';
import { exitButton, renderFinished } from '/js/core/dom.js';
import { app } from '/js/core/env.js';
import { esc } from '/js/core/format.js';
import { poll, state } from '/js/core/state.js';
import { subscribeCarrera } from '/js/core/realtime.js';
import { carreraRankings } from '/js/core/carrera-presentation.js';
import { bindCarreraBuzzInput } from '/js/player/carrera-input.js';

export async function renderCarreraPlayer(id, initial = state.game) {
  const playerId = state.player?.id || sessionStorage.getItem(`bingo-player-${id}`);
  const joinToken = sessionStorage.getItem(`bingo-token-${id}`);
  let latest = initial;
  let lastHeartbeat = 0;
  let live = true;
  let unsubscribe = null;
  const paint = () => {
    if (!live) return;
    const carrera = latest?.carrera || { status: 'waiting', queue: [], scores: {} };
    const ownIndex = (carrera.queue || []).findIndex(item => item.playerId === playerId);
    const excluded = (carrera.excludedPlayerIds || []).includes(playerId);
    const current = carrera.currentPlayerId === playerId;
    const closed = carrera.status === 'won';
    const canBuzz = carrera.status === 'playing' || carrera.status === 'answering';
    let message = 'Escolta la cançó i prem el botó quan la sàpigues.';
    if (closed) message = 'Ronda resolta. L’administrador prepararà la següent cançó.';
    else if (current) message = 'Et toca! Digues la resposta a l’administrador.';
    else if (ownIndex >= 0) message = `Estàs a la cua, posició ${ownIndex + 1}.`;
    else if (excluded) message = 'Has fallat aquesta cançó. Espera la següent.';
    const playerList = carreraRankings(latest?.players, carrera.scores).map(player => {
      return `<div class="carrera-score-row"><strong>${esc(player.name)}</strong><b>${esc(player.score)} pts</b></div>`;
    });
    app.innerHTML = `<main class="mobile-page carrera-player-page"><div class="join-topline"><img class="join-logo" src="/imgs/bingo_logo_icon.png" alt="Bingo Musical" /><span class="join-player-tag">CARRERA</span></div><section class="panel carrera-score-panel"><div class="eyebrow">Marcador</div>${playerList.join('') || '<span class="empty">Encara no hi ha punts.</span>'}</section><div class="eyebrow">Sala ${esc(id)} · ${esc(state.player?.name || 'Jugador')}</div><section class="panel carrera-player-panel"><div class="carrera-live-status" role="status" aria-live="polite">${esc(message)}</div><button class="carrera-buzz-button" data-carrera-buzz type="button" ${canBuzz && ownIndex < 0 && !excluded ? '' : 'disabled'}>${closed ? 'RONDA RESOLTA' : current ? 'HAS DE RESPONDRE' : ownIndex >= 0 ? `A LA CUA · ${ownIndex + 1}` : 'JA LA SÉ!'}</button><p class="carrera-player-hint">La música es pot aturar mentre l’administrador escolta les respostes. Pots afegir-te a la cua.</p></section>${exitButton()}</main>`;
  };
  const refresh = async () => {
    if (!live) return;
    try {
      latest = await api(`/api/games/${encodeURIComponent(id)}?view=player&playerId=${encodeURIComponent(playerId)}`);
      state.game = latest;
      if (latest.status === 'finished') {
        live = false;
        if (poll.timer) clearInterval(poll.timer);
        await unsubscribe?.();
        return renderFinished('player', latest.finalResults, latest.playerOutcome);
      }
      const now = Date.now();
      if (now - lastHeartbeat > 12000) {
        lastHeartbeat = now;
        await api(`/api/games/${encodeURIComponent(id)}/heartbeat`, json({ playerId, joinToken }));
      }
      paint();
    } catch (error) {
      if (error?.code === 'participant_auth_required') live = false;
    }
  };
  paint();
  const unbindBuzz = bindCarreraBuzzInput(app, async () => {
    if (!live) return;
    try {
      latest = await api(`/api/games/${encodeURIComponent(id)}/carrera/buzz`, json({ playerId, joinToken }));
      state.game = latest;
      paint();
    } catch (error) {
      const status = document.querySelector('.carrera-live-status');
      if (status) status.textContent = error.message;
      await refresh();
    }
  });
  try { unsubscribe = await subscribeCarrera(id, () => refresh()); } catch {}
  window.addEventListener('pagehide', () => { unbindBuzz(); unsubscribe?.(); }, { once: true });
  poll.timer = setInterval(refresh, 2500);
}
