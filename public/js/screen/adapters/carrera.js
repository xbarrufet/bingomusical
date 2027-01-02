import { esc } from '/js/core/format.js';
import { carreraRankings } from '/js/core/carrera-presentation.js';
import { carreraHasSong, carreraPromptLabel, carreraScreenPhase, carreraScreenSolution } from '/js/screen/carrera-model.js';
import { connectedPlayers, startButtonLabel } from '/js/screen/lobby.js';
import { classicActions } from '/js/screen/tv-controls.js';
import { createLyricsZone, lyricsZoneHtml } from '/js/screen/lyrics-zone.js';

function prompt(data) {
  return { className: 'screen-reveal carrera-tv-song-state', html: `<span>Carrera</span><b>${carreraPromptLabel(data)}</b>` };
}

function scoreRows(data) {
  return carreraRankings(data.players, data.carrera?.scores)
    .map(player => `<div class="carrera-tv-score"><strong>${esc(player.name)}</strong><b>${esc(player.score)} pts</b></div>`)
    .join('') || '<span class="empty">Esperant jugadors…</span>';
}

export function carreraAdapter() {
  let lyricsZone = null;
  let revealed = false;
  return {
    title: 'Carrera · Smart TV',
    pageClass: 'carrera-screen-page',
    acceptsPlayers: true,
    profile: {
      actions: classicActions,
      phase: carreraScreenPhase,
      start: data => ({ label: startButtonLabel(connectedPlayers(data)), off: !connectedPlayers(data) }),
      primary: () => 'toggle',
      controlState: () => ({
        toggle: { hidden: true, off: true },
        reveal: { hidden: true, off: true },
        next: { hidden: true, off: true }
      })
    },
    stateLabel: data => (carreraScreenPhase(data) === 'lobby' ? 'Carrera · sala d’espera' : 'Carrera'),
    hasSong: carreraHasSong,
    prompt,
    solution: carreraScreenSolution,
    extraHtml: () => `<section class="carrera-tv-queue"><h2>Cua de respostes</h2><div class="carrera-tv-current" id="carrera-tv-current"></div><ol id="carrera-tv-queue"></ol></section>${lyricsZoneHtml()}`,
    sideHtml: () => '<section class="carrera-tv-scoreboard"><h2>Puntuacions</h2><div id="carrera-tv-scores"></div></section>',
    paintSide(data) {
      const target = document.querySelector('#carrera-tv-scores');
      if (target) target.innerHTML = scoreRows(data);
    },
    mount({ id }) {
      lyricsZone = createLyricsZone({ id, isHidden: () => !revealed });
    },
    async refresh(data) {
      revealed = data.carrera?.status === 'won' && data.round?.status === 'revealed';
      await lyricsZone?.refresh(revealed ? data : { ...data, config: { ...data.config, lyrics: 'off' } });
      const carrera = data.carrera || {};
      const current = carrera.queue?.find(item => item.playerId === carrera.currentPlayerId);
      const active = document.querySelector('#carrera-tv-current');
      const queue = document.querySelector('#carrera-tv-queue');
      const queueSection = queue?.closest('.carrera-tv-queue');
      if (queueSection) queueSection.hidden = revealed;
      if (active) active.innerHTML = current ? `<span>Respon ara</span><strong>${esc(current.playerName)}</strong>` : '';
      if (queue)
        queue.innerHTML = (carrera.queue || []).map((item, index) => `<li class="${item.playerId === carrera.currentPlayerId ? 'is-current' : ''}"><b>${index + 1}.</b> ${esc(item.playerName)}</li>`).join('') || '<li class="empty">Ningú a la cua</li>';
    }
  };
}
