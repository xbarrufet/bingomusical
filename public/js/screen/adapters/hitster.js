// Adaptador de la TV per a Hitster BSO i Custom: pregunta amb compte enrere, targetes de resposta dels jugadors i informació de la solució.
// La revisió i edició de dades de la cançó es fa només a la consola d'administració, no a la TV.
import { api, json } from '/js/core/api.js';
import { esc, gameStateLabel, hitsterInfoHtml, hitsterPlayerState, hitsterStateBadge } from '/js/core/format.js';
import { connectedPlayers, startButtonLabel } from '/js/screen/lobby.js';
import { classicActions, isLobby } from '/js/screen/tv-controls.js';

const COLOR_LABELS = { green: 'Verd', pink: 'Rosa', purple: 'Morat', yellow: 'Groc', blue: 'Blau' };
const COLORS = Object.keys(COLOR_LABELS);

// Ronda visible: durant la preparació (o si falla) encara no hi ha ronda que mostrar.
function roundState(data) {
  const round = data.hitster?.round;
  const prepare = round?.prepare || data.hitster?.prepare;
  const preparing = prepare?.status === 'preparing';
  const failed = prepare?.status === 'failed';
  return { prepare, preparing, failed, round: preparing || failed ? null : round, raw: round };
}

const isRevealed = round => Boolean(round?.solution) && round.status !== 'answering';

function questionText({ round, preparing, failed, prepare }) {
  if (preparing) return 'Preparant la cançó...';
  if (failed) return prepare.message || 'No hi ha cap cançó vàlida.';
  return round?.question?.text || 'Esperant la següent pregunta…';
}

function countdownText(round, paused) {
  if (!round) return '';
  if (round.status !== 'answering') return 'Respostes revelades';
  const now = round.timerPausedAt || Date.now();
  return `${Math.max(0, Math.ceil((round.deadlineAt - now) / 1000))} s${paused ? ' · Pausat' : ''}`;
}

function colorCountersHtml(ledger) {
  return COLORS.map(color => {
    const correct = ledger.includes(color);
    return `<span class="screen-color-count ${color} ${correct ? 'is-correct' : ''}">${COLOR_LABELS[color]} ${correct ? '1' : '0'}</span>`;
  }).join('');
}

function answerTextHtml(round, answer) {
  if (answer) return round.status === 'answering' ? 'Ha contestat' : esc(String(answer.value));
  return round?.status === 'answering' || !round ? 'Pendent' : 'Incorrecta';
}

function playerCardHtml({ player, data, round, canValidate }) {
  const answer = round?.answers?.find(item => item.playerId === player.id);
  const answered = round?.answeredPlayerIds?.includes(player.id);
  const status = answer ? answer.validationStatus || answer.status : 'incorrect';
  const ledger = data.hitster?.correctColors?.[player.id] || [];
  const toggleId = canValidate && answer && round?.status !== 'answering' ? player.id : null;
  const state = hitsterPlayerState(round, answer || (answered ? { playerId: player.id } : null));
  const classes = [
    'screen-player',
    `state-${state}`,
    answered && 'is-answered',
    ledger.includes(round?.color) && 'is-valid',
    answer && status === 'pending' && 'is-pending'
  ];
  const statusHtml =
    round && round.status !== 'answering' && answer
      ? `<small class="screen-answer-status answer-${esc(status)}">${esc(status)}</small>`
      : '';
  return `
    <div class="${classes.filter(Boolean).join(' ')}">
      <div class="screen-player-head">
        ${hitsterStateBadge(state, toggleId)}
        <span class="player-dot ${player.connected ? 'connected' : ''}"></span>
        <span class="screen-player-name">${esc(player.name || answer?.playerName || 'Jugador')}</span>
      </div>
      <div class="screen-player-response"><span class="screen-answer">${answerTextHtml(round, answer)}</span>${statusHtml}</div>
      <span class="screen-colors">${colorCountersHtml(ledger)}</span>
    </div>`;
}

export function hitsterAdapter() {
  let validating = false;
  let canValidate = false;

  return {
    title: 'Hitster · TV',
    pageClass: 'hitster-screen-page',
    acceptsPlayers: true,
    profile: {
      actions: { ...classicActions, reveal: 'hitster/reveal', next: 'hitster/round' },
      phase: data => (isLobby(data) ? 'lobby' : 'playing'),
      primary: data => (roundState(data).round?.status === 'answering' ? 'reveal' : 'next'),
      start: data => ({ label: startButtonLabel(connectedPlayers(data)), off: !connectedPlayers(data) }),
      controlState(data) {
        const { round, preparing } = roundState(data);
        const nextLabel = preparing ? 'Preparant...' : round && round.status !== 'answering' ? 'Continua' : 'Nova pregunta';
        return {
          toggle: { label: data.paused ? 'Reprèn' : 'Pausa', off: !round },
          reveal: { off: round?.status !== 'answering' },
          next: { label: nextLabel, off: round?.status === 'answering' || data.status === 'finished' || preparing }
        };
      }
    },
    stateLabel: data => gameStateLabel(data.status),
    hasSong: data => {
      const { raw, preparing, failed } = roundState(data);
      return Boolean(raw) || preparing || failed;
    },
    prompt(data) {
      const state = roundState(data);
      const color = state.round?.color || '';
      return {
        className: `screen-reveal is-question hitster-question-panel ${color}`,
        html: `
          <span>${state.round ? COLOR_LABELS[color] : 'Hitster'}</span>
          <b>${esc(questionText(state))}</b>
          <strong>${esc(countdownText(state.round, data.paused))}</strong>`
      };
    },
    solution(data) {
      const { round } = roundState(data);
      if (!isRevealed(round)) return null;
      const solution = round.solution;
      const music = Boolean(solution.trackTitle || solution.artistName);
      return {
        className: `hitster-revealed-top ${round.color || ''}`,
        image: round.cover,
        title: music ? solution.trackTitle : solution.songTitle || '',
        artist: music ? solution.artistName : solution.songArtist || '',
        year: solution.releaseYear
      };
    },
    extraHtml: () => '<div class="hitster-tv-info" id="hitster-tv-info" hidden></div>',
    refresh(data) {
      const info = document.querySelector('#hitster-tv-info');
      const { round } = roundState(data);
      const revealed = isRevealed(round);
      info.hidden = !revealed;
      info.innerHTML = revealed ? hitsterInfoHtml(round.solution) : '';
    },
    sideHtml: () => `
      <div class="screen-players-zone">
        <div class="eyebrow">Jugadors connectats</div>
        <div class="screen-players is-answers" id="hitster-tv-players"></div>
      </div>`,
    paintSide(data) {
      const { round } = roundState(data);
      const box = document.querySelector('#hitster-tv-players');
      box.classList.toggle('is-two-columns', data.players.length > 5);
      box.innerHTML = data.players.map(player => playerCardHtml({ player, data, round, canValidate })).join('');
    },
    busy: () => validating,
    // Validar a mà la resposta d'un jugador (només des de la TV vinculada).
    mount({ id, tv, headers, apply }) {
      canValidate = Boolean(tv);
      document.querySelector('#hitster-tv-players').addEventListener('click', async event => {
        const control = event.target.closest('[data-toggle-player]');
        if (!control) return;
        validating = true;
        control.disabled = true;
        try {
          const body = { playerId: control.dataset.togglePlayer, correct: control.dataset.toggleCorrect === 'true' };
          const request = json(body);
          apply(await api(`/api/games/${id}/hitster/resolve`, { ...request, headers: { ...request.headers, ...headers } }));
        } catch (error) {
          control.disabled = false;
          alert(error.message);
        } finally {
          validating = false;
        }
      });
    }
  };
}
