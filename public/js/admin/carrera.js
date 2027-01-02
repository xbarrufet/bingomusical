import { api, json } from '/js/core/api.js';
import { renderAdminFinalResults } from '/js/core/dom.js';
import { adminUrl, app, isAdminPc } from '/js/core/env.js';
import { esc } from '/js/core/format.js';
import { poll, state } from '/js/core/state.js';
import { deviceSelectorHtml, mountDeviceSelector } from '/js/device-selector.js';
import {
  adminConsoleDashboard,
  adminConsoleFrame,
  mountAdminConsoleNext,
  mountAdminConsolePause,
  mountAdminConsoleReveal,
  mountAdminConsoleTvControls,
  renderAdminConsoleSong,
  setAdminConsoleNextDisabled,
  setAdminConsolePause,
  setAdminConsoleReveal
} from '/js/admin/console.js';
import { carreraRankings } from '/js/core/carrera-presentation.js';
import { subscribeCarrera } from '/js/core/realtime.js';

export async function carreraHomeView() {
  const { wizardView } = await import('/js/admin/wizard.js');
  return wizardView();
}

function lobbyHtml(game) {
  const connected = game.players.some(player => player.connected);
  return `<div class="carrera-lobby"><div id="carrera-admin-feedback" class="form-hint" role="status" aria-live="polite"></div><h2>Jugadors a la sala</h2><div class="carrera-players" id="carrera-lobby-players"></div><button class="button primary" type="button" data-carrera-action="start" ${connected ? '' : 'disabled'}>Inicia la cursa</button><p class="carrera-admin-note">Cal que hi hagi almenys un jugador connectat per començar.</p></div>`;
}

function gameHtml() {
  return `<div class="carrera-round-state"><div id="carrera-admin-feedback" class="form-hint" role="status" aria-live="polite"></div><div class="carrera-answering" id="carrera-current-answer" hidden></div><div class="carrera-admin-actions"><button class="button primary" type="button" data-carrera-action="correct" hidden>Correcte</button><button class="button secondary" type="button" data-carrera-action="wrong" hidden>Incorrecte</button></div><h3>Cua de resposta</h3><ol class="carrera-queue" id="carrera-answer-queue"></ol><p class="carrera-admin-note">La puntuació compta només els segons en què la cançó sona.</p></div>`;
}

export async function carreraAdminView(id, first) {
  document.title = 'Carrera · Control';
  let game = first;
  let closed = false;
  let unsubscribe = null;
  const lobby = game.status === 'lobby';
  const body = adminConsoleDashboard({
    specificHtml: lobby ? lobbyHtml(game) : gameHtml(),
    asideHtml: '<aside class="panel carrera-score-panel"><div class="eyebrow">Marcador</div><div id="carrera-scoreboard"></div></aside>',
    dashboardClass: 'has-aside carrera-console-dashboard',
    mainClass: 'carrera-console-main',
    reveal: true
  });
  app.innerHTML = adminConsoleFrame({
    id,
    gameTitle: game.config?.carreraMode === 'bso' ? 'Carrera BSO' : 'Carrera',
    infoHtml: `<p class="game-playlist">Playlist: <strong>${esc(game.playlist.name)}</strong> · ${esc(game.playlist.songCount)} cançons</p>`,
    deviceHtml: deviceSelectorHtml(),
    bodyHtml: body,
    adminPc: isAdminPc,
    pageClass: 'carrera-admin-page',
    gameState: game.status
  });

  const render = data => {
    game = data;
    state.game = data;
    document.querySelector('.admin-page')?.setAttribute('data-game-state', data.status);
    window.deviceSelectorUpdate?.(data);
    if (data.status === 'finished') {
      closed = true;
      if (poll.timer) clearInterval(poll.timer);
      renderAdminFinalResults(data.finalResults);
      return;
    }
    const roundSong = data.round?.song;
    renderAdminConsoleSong({ title: roundSong?.title, artist: roundSong?.artist, year: roundSong?.year, image: roundSong?.cover, number: data.round?.playlistNumber });
    setAdminConsolePause({ paused: data.carrera?.status === 'paused', disabled: !['playing', 'paused'].includes(data.carrera?.status) });
    setAdminConsoleNextDisabled(data.status === 'finished');
    setAdminConsoleReveal({ revealed: false, disabled: false });
    if (data.status === 'lobby') {
      const roster = document.querySelector('#carrera-lobby-players');
      if (roster)
        roster.innerHTML = data.players.length
          ? data.players.map(player => `<span class="carrera-player-chip ${player.connected ? 'is-connected' : ''}">${esc(player.name)}</span>`).join('')
          : '<span class="empty">Esperant jugadors…</span>';
      const start = document.querySelector('[data-carrera-action="start"]');
      if (start) start.disabled = !data.players.some(player => player.connected);
    } else {
      const carrera = data.carrera || {};
      const current = carrera.queue?.find(item => item.playerId === carrera.currentPlayerId);
      const answering = carrera.status === 'answering';
      const answer = document.querySelector('#carrera-current-answer');
      if (answer) {
        answer.hidden = !current;
        answer.innerHTML = current
          ? `<span>Respon ara</span><strong>${esc(current.playerName)}</strong><small>${(Number(current.elapsedMs) / 1000).toFixed(1)} s · ${current.elapsedMs < 10000 ? '5' : current.elapsedMs <= 25000 ? '3' : '1'} punts si l’encerta</small>`
          : '';
      }
      const correct = document.querySelector('[data-carrera-action="correct"]');
      const wrong = document.querySelector('[data-carrera-action="wrong"]');
      correct.hidden = !answering;
      correct.disabled = !answering;
      wrong.hidden = !answering;
      wrong.disabled = !answering;
      const queue = document.querySelector('#carrera-answer-queue');
      if (queue) {
        const revealed = carrera.status === 'won' && data.round?.status === 'revealed';
        queue.hidden = revealed;
        if (queue.previousElementSibling) queue.previousElementSibling.hidden = revealed;
        queue.innerHTML = (carrera.queue || []).map((item, index) => `<li class="${item.playerId === carrera.currentPlayerId ? 'is-current' : ''}"><b>${index + 1}.</b> ${esc(item.playerName)}</li>`).join('') || '<li class="empty">Ningú a la cua</li>';
      }
    }
    const scoreboard = document.querySelector('#carrera-scoreboard');
    if (scoreboard) {
      const rows = carreraRankings(data.players, data.carrera?.scores).map(player => `<div class="carrera-score-row"><strong>${esc(player.name)}</strong><b>${esc(player.score)} punts</b></div>`);
      scoreboard.innerHTML = rows.join('') || '<span class="empty">Encara no hi ha jugadors.</span>';
    }
    const finish = document.querySelector('#finish-game');
    if (data.status === 'finished' && finish) {
      finish.dataset.finished = 'true';
      finish.className = 'button primary admin-next-game';
      finish.textContent = 'Nova partida';
      finish.disabled = false;
      const feedback = document.querySelector('#carrera-admin-feedback');
      if (feedback) feedback.textContent = 'Partida finalitzada.';
    }
  };

  render(game);
  mountDeviceSelector(id, game);
  mountAdminConsoleTvControls(id, game);
  mountAdminConsolePause(async button => {
    button.disabled = true;
    try {
      const action = game.carrera?.status === 'paused' ? 'resume' : 'pause';
      await api(`/api/games/${encodeURIComponent(id)}/carrera/${action}`, { method: 'POST' });
      await refresh();
    } catch (error) {
      button.disabled = false;
      const feedback = document.querySelector('#carrera-admin-feedback');
      if (feedback) feedback.textContent = error.message;
    }
  });
  mountAdminConsoleNext(async button => {
    button.disabled = true;
    try {
      await api(`/api/games/${encodeURIComponent(id)}/carrera/next`, { method: 'POST' });
      await refresh();
    } catch (error) {
      button.disabled = false;
      const feedback = document.querySelector('#carrera-admin-feedback');
      if (feedback) feedback.textContent = error.message;
    }
  });
  mountAdminConsoleReveal(async button => {
    button.disabled = true;
    try {
      await api(`/api/games/${encodeURIComponent(id)}/reveal`, { method: 'POST' });
      await refresh();
    } catch (error) {
      button.disabled = false;
      const feedback = document.querySelector('#carrera-admin-feedback');
      if (feedback) feedback.textContent = error.message;
    }
  });
  const finish = document.querySelector('#finish-game');
  finish.addEventListener('click', async () => {
    if (finish.dataset.finished === 'true') {
      location.href = adminUrl('?new=1');
      return;
    }
    if (!confirm('Vols finalitzar la partida? Jugadors i pantalla de TV en seran fora i no es podrà recuperar.')) return;
    finish.disabled = true;
    try {
      render(await api(`/api/games/${encodeURIComponent(id)}/close`, { method: 'POST' }));
      closed = true;
      if (poll.timer) clearInterval(poll.timer);
    } catch (error) {
      finish.disabled = false;
      const feedback = document.querySelector('#carrera-admin-feedback');
      if (feedback) feedback.textContent = error.message;
    }
  });

  app.addEventListener('click', async event => {
    const button = event.target.closest('[data-carrera-action]');
    if (!button || closed) return;
    const action = button.dataset.carreraAction;
    button.disabled = true;
    try {
      if (action === 'start') {
        await api(`/api/games/${encodeURIComponent(id)}/start`, { method: 'POST' });
        location.reload();
        return;
      }
      if (action === 'next') await api(`/api/games/${encodeURIComponent(id)}/carrera/next`, { method: 'POST' });
      else if (action === 'toggle') await api(`/api/games/${encodeURIComponent(id)}/carrera/${game.carrera?.status === 'paused' ? 'resume' : 'pause'}`, { method: 'POST' });
      else if (action === 'reveal') return;
      else await api(`/api/games/${encodeURIComponent(id)}/carrera/resolve`, json({ correct: action === 'correct' }));
      await refresh();
    } catch (error) {
      button.disabled = false;
      const feedback = document.querySelector('#carrera-admin-feedback');
      if (feedback) feedback.textContent = error.message;
    }
  });

  async function refresh() {
    try {
      render(await api(`/api/games/${encodeURIComponent(id)}`));
    } catch (error) {
      const feedback = document.querySelector('#carrera-admin-feedback');
      if (feedback) feedback.textContent = error.message;
    }
  }
  try {
    unsubscribe = await subscribeCarrera(id, refresh);
  } catch {}
  poll.timer = setInterval(refresh, 2500);
  window.addEventListener('pagehide', () => unsubscribe?.(), { once: true });
}
