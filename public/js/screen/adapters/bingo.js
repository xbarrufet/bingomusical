// Adaptador de la TV per a Bingo i Descobriment: números sortits a la dreta, lletra (o llista de cançons) a la zona inferior.
import { gameStateLabel } from '/js/core/format.js';
import { connectedPlayers, startButtonLabel } from '/js/screen/lobby.js';
import { createLyricsZone, lyricsZoneHtml } from '/js/screen/lyrics-zone.js';
import { createPlayedGrid, playedGridHtml } from '/js/screen/played-grid.js';
import { classicActions, classicControlState, isLobby } from '/js/screen/tv-controls.js';

// Compte enrere informatiu de la cançó (només si la partida té temps per cançó): arriba a 0 i s'hi queda.
function countdownHtml(data) {
  const timer = data.timer;
  if (!timer) return '';
  const now = timer.pausedAt || Date.now();
  return `<strong>${Math.max(0, Math.ceil((timer.deadlineAt - now) / 1000))} s${data.paused ? ' · Pausat' : ''}</strong>`;
}

export function bingoAdapter({ id, initial }) {
  const discovery = initial.gameType === 'discovery';
  const paintPlayed = createPlayedGrid();
  let lyrics = null;

  // Descobriment no té sala d'espera real (comença en joc): fins que no sona la primera cançó se'n mostra una de simulada.
  const phase = data =>
    discovery ? (data.status === 'playing' && !data.drawn.length ? 'lobby' : 'playing') : isLobby(data) ? 'lobby' : 'playing';

  return {
    title: 'Screen · Bingo Musical',
    pageClass: '',
    acceptsPlayers: !discovery,
    profile: {
      actions: discovery ? { ...classicActions, start: 'draw' } : classicActions,
      phase,
      start: data =>
        discovery
          ? { label: 'Començar partida', off: false }
          : { label: startButtonLabel(connectedPlayers(data)), off: !connectedPlayers(data) },
      controlState: classicControlState
    },
    stateLabel: data => (discovery && phase(data) === 'lobby' ? 'Preparada per començar' : gameStateLabel(data.status)),
    hasSong: data => data.drawn.length > 0,
    prompt: data => ({ className: 'screen-reveal', html: `<span>Cançó en marxa...</span>${countdownHtml(data)}` }),
    solution(data) {
      const last = data.drawn.at(-1);
      if (!data.revealed || !last?.title) return null;
      return { image: last.image, title: last.title, artist: last.artist, year: last.year, number: last.playlistNumber };
    },
    extraHtml: () => lyricsZoneHtml({ showList: Boolean(initial.playlistDisplay?.show) }),
    sideHtml: playedGridHtml,
    paintSide: paintPlayed,
    mount: ({ setLyricsSynced }) => {
      lyrics = createLyricsZone({ id, playlistDisplay: initial.playlistDisplay, onLyricsKind: setLyricsSynced });
    },
    refresh: data => lyrics.refresh(data)
  };
}
