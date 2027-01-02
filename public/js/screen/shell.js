// Pantalla de TV comuna a Bingo, Descobriment i Hitster. El shell pinta l'estructura i el que és igual a tots els jocs
// (sala d'espera, botons, fitxa de la cançó revelada, sondeig); cada joc aporta un adaptador amb la seva part (vegeu adapters/).
//
// Contracte d'un adaptador:
//   title, pageClass, acceptsPlayers
//   profile                      → accions, fase, botó d'inici i estat dels botons (vegeu tv-controls.js)
//   stateLabel(data)             → etiqueta d'estat de la partida
//   hasSong(data)                → ja hi ha cançó (o ronda) en joc
//   prompt(data)                 → { className, html } de la zona superior mentre la cançó no és revelada
//   solution(data)               → dades de la fitxa (songCardHtml) quan la cançó és revelada, o null
//   extraHtml() / refresh(data)  → zona inferior esquerra
//   sideHtml() / paintSide(data) → columna dreta mentre es juga
//   mount(ctx), busy()           → ganxos opcionals (listeners propis; pausa el repintat mentre hi ha una acció en curs)
import { api } from '/js/core/api.js';
import { auth } from '/js/core/auth.js';
import { renderFinished } from '/js/core/dom.js';
import { app } from '/js/core/env.js';
import { poll } from '/js/core/state.js';
import { joinPanelHtml, loadJoinInfo, noPlayersHtml, playerChipHtml, playersZoneHtml } from '/js/screen/lobby.js';
import { songCardHtml, watchSongCard } from '/js/screen/song-card.js';
import { mountTvControls } from '/js/screen/tv-controls.js';

const POLL_MS = 1000;

const WAITING_CARDS = {
  lobby: '<span>Sala preparada</span><b>Esperant l’inici…</b>',
  noSong: '<span>Partida iniciada</span><b>Esperant la cançó…</b>'
};

// Estils en línia: no depenen d'un CSS antic a la memòria cau de la TV.
function toggle(el, visible, shownDisplay = '') {
  if (!el) return;
  el.hidden = !visible;
  el.style.display = visible ? shownDisplay : 'none';
}

const skeletonHtml = ({ adapter, join, controls }) => `
  <main class="screen-page ${adapter.pageClass}" data-game-state="">
    <section class="screen-layout">
      <div class="screen-status">
        <div class="screen-state-label" id="screen-state-label" role="status" aria-live="polite"></div>
        <div class="screen-reveal" id="screen-reveal"></div>
        <div class="screen-lyrics-zone" id="screen-extra">${adapter.extraHtml()}</div>
        ${controls ? '<div class="screen-sync-box" id="screen-sync-box"></div>' : ''}
      </div>
      <div class="screen-qr">
        <div class="screen-lobby" id="screen-lobby">
          ${adapter.acceptsPlayers ? joinPanelHtml({ id: join.id, ...join }) + playersZoneHtml() : noPlayersHtml()}
        </div>
        <div class="screen-game-side" id="screen-game-side" hidden>${adapter.sideHtml()}</div>
        ${
          controls
            ? `<div class="screen-controls">
                <div id="screen-start-box"><button class="button primary tv-start-button" id="screen-start" type="button">Començar partida</button></div>
                <div id="screen-play-box"></div>
              </div>`
            : ''
        }
      </div>
    </section>
  </main>`;

export async function mountTvShell({ id, tv, adapter }) {
  document.title = adapter.title;
  const join = adapter.acceptsPlayers ? { id, ...(await loadJoinInfo(id)) } : null;
  const canControl = Boolean(tv || auth.hasOrganizerSession());
  app.innerHTML = skeletonHtml({ adapter, join, controls: canControl });
  watchSongCard();

  const headers = tv ? { 'X-TV-Session': tv.sessionId, 'X-TV-Secret': tv.secret } : {};
  const page = document.querySelector('.screen-page');
  const label = document.querySelector('#screen-state-label');
  const top = document.querySelector('#screen-reveal');
  const lobbyBox = document.querySelector('#screen-lobby');
  const sideBox = document.querySelector('#screen-game-side');
  const startBox = document.querySelector('#screen-start-box');
  let paintedTop = '';
  let controls = null;
  let finishedRendered = false;

  const paintTop = (data, phase) => {
    let className = 'screen-reveal';
    let html = WAITING_CARDS[phase === 'lobby' ? 'lobby' : 'noSong'];
    if (phase !== 'lobby' && adapter.hasSong(data)) {
      const card = adapter.solution(data);
      if (card) {
        className = `screen-reveal revealed ${card.className || ''}`;
        html = songCardHtml(card);
      } else ({ className, html } = adapter.prompt(data));
    }
    const key = `${className}|${html}`;
    if (key === paintedTop) return;
    paintedTop = key;
    top.className = className;
    top.innerHTML = html;
  };

  const paintLobby = data => {
    if (!adapter.acceptsPlayers) return;
    document.querySelector('#screen-players').innerHTML = data.players.map(playerChipHtml).join('');
  };

  const render = data => {
    if (data.status === 'finished') {
      if (!finishedRendered) {
        finishedRendered = true;
        renderFinished('screen', data.finalResults);
      }
      return;
    }
    const phase = adapter.profile.phase(data);
    page.setAttribute('data-game-state', data.status);
    label.textContent = adapter.stateLabel(data);
    toggle(lobbyBox, phase === 'lobby', 'contents');
    toggle(sideBox, phase !== 'lobby', 'contents');
    toggle(startBox, phase === 'lobby');
    if (phase === 'lobby') paintLobby(data);
    else adapter.paintSide(data);
    paintTop(data, phase);
  };

  // Una acció pròpia del joc (per exemple validar una resposta) retorna la partida actualitzada: es pinta al moment.
  const apply = data => {
    render(data);
    controls?.update(data);
  };

  if (canControl) {
    const panel = {
      actions: document.querySelector('#screen-play-box'),
      sync: document.querySelector('#screen-sync-box'),
      start: document.querySelector('#screen-start')
    };
    controls = mountTvControls(id, headers, { panel, profile: adapter.profile });
  }
  adapter.mount?.({ id, tv, headers, apply, setLyricsSynced: value => controls?.setLyricsSynced(value) });

  const refresh = async () => {
    const data = await api(`/api/games/${id}?view=screen`, { headers });
    if (!adapter.busy?.()) render(data);
    controls?.update(data);
    await adapter.refresh?.(data);
  };
  await refresh();
  poll.timer = setInterval(async () => {
    try {
      await refresh();
    } catch {
      /* es reintenta al cicle següent */
    }
  }, POLL_MS);
}
