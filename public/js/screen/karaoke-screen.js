// Pantalla de TV del Karaoke: cua de peticions a la dreta, cançó en joc i lletra a l'esquerra.
// Karaoke té el seu propi flux (cua, «Reprodueix»), per això no passa pel shell comú de la TV.
import { api } from '/js/core/api.js';
import { auth } from '/js/core/auth.js';
import { renderFinished } from '/js/core/dom.js';
import { app } from '/js/core/env.js';
import { esc, gameStateLabel } from '/js/core/format.js';
import { poll } from '/js/core/state.js';
import { joinPanelHtml, loadJoinInfo } from '/js/screen/lobby.js';
import { createLyricsZone, lyricsZoneHtml } from '/js/screen/lyrics-zone.js';
import { songCardHtml, watchSongCard } from '/js/screen/song-card.js';
import { mountTvControls } from '/js/screen/tv-controls.js';

const POLL_MS = 1200;

const queueItemHtml = (item, index) => `
  <div class="screen-player screen-queue-item">
    <b>${index + 1}</b>
    <span><strong>${esc(item.title)}</strong><small>${esc(item.artist)}</small><em>Demanada per ${esc(item.name)}</em></span>
  </div>`;

const queueHtml = queue =>
  queue.length ? queue.map(queueItemHtml).join('') : '<div class="screen-queue-empty">Cap petició. Escaneja el QR i fes la teva!</div>';

function paintReveal(data) {
  const reveal = document.querySelector('#screen-reveal');
  const last = data.drawn.at(-1);
  reveal.className = 'screen-reveal';
  if (data.status !== 'playing') reveal.innerHTML = '<span>Sala preparada</span><b>Esperant l’inici…</b>';
  else if (data.revealed && last?.title) {
    reveal.className = 'screen-reveal revealed';
    reveal.innerHTML = songCardHtml({
      image: last.image,
      title: last.title,
      artist: last.artist,
      note: last.requestedBy ? `Demanada per ${last.requestedBy}` : ''
    });
  } else if (last?.title) reveal.innerHTML = '<span>Cançó en joc</span><b>Endevina-la!</b>';
  else reveal.innerHTML = '<span>Karaoke</span><b>Escaneja el QR i demana la teva cançó!</b>';
}

export async function karaokeScreenView(id, tv, initial) {
  const join = await loadJoinInfo(id, 'QR per unir-se al karaoke');
  const joinPanel = joinPanelHtml({ id, ...join, title: 'Uneix-te al karaoke', hint: 'Escaneja per fer peticions' });
  app.innerHTML = `
    <main class="screen-page" data-game-state="${esc(initial.status)}">
      <section class="screen-layout">
        <div class="screen-status">
          <div class="screen-state-label" id="screen-state-label" role="status" aria-live="polite">${esc(gameStateLabel(initial.status))}</div>
          <div class="screen-reveal" id="screen-reveal"><span>La cançó sonarà aquí</span><b>Esperant la següent cançó…</b></div>
          <div class="screen-lyrics-zone">${lyricsZoneHtml()}</div>
        </div>
        <div class="screen-qr is-karaoke">
          ${joinPanel}
          <div class="screen-players-zone">
            <div class="eyebrow">Cua de peticions</div>
            <div class="screen-players is-queue" id="screen-players"></div>
          </div>
        </div>
      </section>
    </main>`;
  watchSongCard();

  const render = data => {
    if (data.status === 'finished') return renderFinished('screen');
    document.querySelector('.screen-page')?.setAttribute('data-game-state', data.status);
    document.querySelector('#screen-state-label').textContent = gameStateLabel(data.status);
    document.querySelector('#screen-players').innerHTML = queueHtml(data.karaoke?.queue || []);
    paintReveal(data);
  };

  let controls = null;
  if (tv) controls = mountTvControls(id, { 'X-TV-Session': tv.sessionId, 'X-TV-Secret': tv.secret });
  else if (auth.hasOrganizerSession()) controls = mountTvControls(id, {}, { syncOnly: true });
  const lyrics = createLyricsZone({ id, karaoke: true, onLyricsKind: kind => controls?.setLyricsSynced(kind) });

  const refresh = async () => {
    const data = await api(`/api/games/${id}?view=screen`);
    render(data);
    controls?.update(data);
    await lyrics.refresh(data);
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
