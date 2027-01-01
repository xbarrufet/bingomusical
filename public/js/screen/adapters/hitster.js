// Adaptador de la TV per a Hitster BSO i Hits: pregunta amb compte enrere, targetes de resposta dels jugadors i informació de la solució.
// La revisió i edició de dades de la cançó es fa només a la consola d'administració, no a la TV.
import { api, json } from '/js/core/api.js';
import { esc, gameStateLabel, hitsterInfoHtml, hitsterPlayerState, hitsterRoundOf, hitsterStateBadge } from '/js/core/format.js';
import { connectedPlayers, startButtonLabel } from '/js/screen/lobby.js';
import { createLyricsZone, lyricsZoneHtml } from '/js/screen/lyrics-zone.js';
import { classicActions, isLobby } from '/js/screen/tv-controls.js';

const COLOR_LABELS = { green: 'Verd', pink: 'Rosa', purple: 'Morat', yellow: 'Groc', blue: 'Blau' };
const COLORS = Object.keys(COLOR_LABELS);

// Ronda visible: durant la preparació (o si falla) encara no hi ha ronda que mostrar.
function roundState(data) {
  const round = hitsterRoundOf(data);
  const prepare = data.hitster?.prepare;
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

// Franja inferior de la TV: la informació de la solució i la lletra (només un dels dos es veu).
// A Hits, la lletra substitueix la informació quan n'hi ha; a BSO es veu la informació i un swap (a la barra de controls) alterna.
export function hitsterAdapter({ initial = {} } = {}) {
  const bso = initial.gameType === 'hitster-bso';
  let validating = false;
  let canValidate = false;
  let lyricsZone = null;
  let setLyricsSynced = () => {};
  let syncedLyrics = false;
  let lyricsHidden = true; // la lletra no es veu fins que l'adaptador decideix que toca
  let view = 'info'; // BSO: 'info' | 'lyrics'
  let viewNumber = null;
  let lastData = null;

  // Decideix quin panell es veu a la franja inferior i repinta la lletra.
  const applyPanels = data => {
    const { round } = roundState(data);
    const revealed = isRevealed(round);
    if ((round?.number ?? null) !== viewNumber) {
      viewNumber = round?.number ?? null;
      view = 'info'; // una ronda nova sempre comença amb la informació
    }
    const showLyrics = revealed && Boolean(lyricsZone?.hasLyrics()) && (!bso || view === 'lyrics');
    lyricsHidden = !showLyrics;
    const info = document.querySelector('#hitster-tv-info');
    info.hidden = !revealed || showLyrics;
    info.innerHTML = revealed && !showLyrics ? hitsterInfoHtml(round.solution) : '';
    lyricsZone?.repaint();
    setLyricsSynced(showLyrics && syncedLyrics);
  };


  return {
    title: 'Hitster · TV',
    pageClass: 'hitster-screen-page',
    acceptsPlayers: true,
    profile: {
      actions: { ...classicActions, reveal: 'hitster/reveal', next: 'hitster/round' },
      phase: data => (isLobby(data) ? 'lobby' : 'playing'),
      primary: data => (roundState(data).round?.status === 'answering' ? 'reveal' : 'next'),
      start: data => ({ label: startButtonLabel(connectedPlayers(data)), off: !connectedPlayers(data) }),
      swap: {
        visible: data => bso && isRevealed(roundState(data).round),
        enabled: () => Boolean(lyricsZone?.hasLyrics()),
        label: () => (view === 'info' ? 'Lletra' : 'Informació'),
        toggle() {
          view = view === 'info' ? 'lyrics' : 'info';
          if (lastData) applyPanels(lastData);
        }
      },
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
    extraHtml: () => `${lyricsZoneHtml()}<div class="hitster-tv-info" id="hitster-tv-info" hidden></div>`,
    async refresh(data) {
      lastData = data;
      await lyricsZone.refresh(data);
      applyPanels(data);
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
    mount({ id, tv, headers, apply, setLyricsSynced: setSynced }) {
      canValidate = Boolean(tv);
      setLyricsSynced = setSynced || setLyricsSynced;
      lyricsZone = createLyricsZone({
        id,
        isHidden: () => lyricsHidden,
        onLyricsKind: value => {
          syncedLyrics = Boolean(value);
          setLyricsSynced(!lyricsHidden && syncedLyrics);
        }
      });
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
