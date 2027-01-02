// Pas 3: sala preparada. Mostra els jugadors que es connecten i deixa iniciar la partida.
import { api } from '/js/core/api.js';
import { adminUrl } from '/js/core/env.js';
import { esc } from '/js/core/format.js';
import { poll } from '/js/core/state.js';
import { launchLinkedTv, pairTvDialog } from '/js/screen/pairing.js';
import { mountDevTestPlayerButton } from '/js/admin/console.js';
import { prefetchLyrics } from '/js/admin/wizard/lyrics-progress.js';
import { frame, json } from '/js/admin/wizard/ui.js';

const NEEDS_PLAYER_HINT = 'Cal almenys un jugador connectat per començar.';

const difficultyLabel = config => (config.difficulty === 'expert' ? 'Expert' : 'Basic');

// Resum d'una línia de la partida creada, segons el joc.
function recapText(data) {
  const config = data.config || {};
  const playlistName = data.playlist?.name || 'Playlist de Spotify';
  if (data.gameType === 'hitster-bso') return `Hitster BSO · ${difficultyLabel(config)} · ${config.songSeconds} segons · Catàleg Hitster`;
  if (data.gameType === 'hitster-hits') return `Hitster Hits · ${difficultyLabel(config)} · ${config.songSeconds} segons · ${playlistName}`;
  if (data.gameType === 'carrera') return `Carrera · ${playlistName}`;
  return `Bingo · ${config.rows}×${config.columns} · ${config.numbersPerRow} cançons per fila · ${playlistName}`;
}

const step3Html = id =>
  `<section class="setup-layout"><section class="panel setup-playlists"><div class="setup-playlist-header"><div><div class="eyebrow">Pas 3</div><h2>Tot a punt</h2></div><button class="button primary setup-start" id="start-game" type="button">Inici Partida</button></div><div class="room-code-card"><span>Codi de sala</span><strong>${esc(
    id
  )}</strong></div><p class="wizard-recap" id="wizard-recap"></p><div class="lyrics-progress" id="lyrics-progress" role="status" hidden></div><p class="form-hint" id="setup-status"></p></section><aside class="panel setup-participants"><div class="eyebrow">Sala en directe</div><h2>Jugadors connectats</h2><div id="setup-players"><span class="empty">Encara no s’ha connectat ningú.</span></div></aside></section>`;

export function renderStep3(w) {
  const id = w.gameId;
  frame(w, step3Html(id));

  const render = data => {
    if (data.status === 'playing') {
      if (poll.timer) clearInterval(poll.timer);
      location.replace(adminUrl(`?admin=${encodeURIComponent(id)}`));
      return;
    }
    w.game = data;
    const recap = document.querySelector('#wizard-recap');
    if (recap) recap.textContent = recapText(data);
    const players = document.querySelector('#setup-players');
    if (players)
      players.innerHTML = data.players.length
        ? data.players.map(player => `<div class="setup-player"><i></i><span>${esc(player.name)}</span></div>`).join('')
        : '<span class="empty">Encara no s’ha connectat ningú.</span>';
    const connected = data.players.filter(player => player.connected).length;
    const startButton = document.querySelector('#start-game');
    if (startButton && !w.starting) {
      startButton.disabled = connected === 0;
      startButton.textContent = connected ? `Inici Partida · ${connected} ${connected === 1 ? 'jugador' : 'jugadors'}` : 'Inici Partida';
    }
    const hint = document.querySelector('#setup-status');
    if (hint && !w.starting) {
      if (connected === 0) hint.textContent = NEEDS_PLAYER_HINT;
      else if (hint.textContent === NEEDS_PLAYER_HINT) hint.textContent = '';
    }
  };

  render(w.game);
  if (w.game?.family !== 'hitster') prefetchLyrics(id, w.game?.config?.lyrics);
  document.querySelector('#launch-tv')?.addEventListener('click', event => launchLinkedTv(id, event.currentTarget));
  document.querySelector('#pair-tv')?.addEventListener('click', () => pairTvDialog(id));
  mountDevTestPlayerButton(id, () => w.game);
  document.querySelector('#start-game').addEventListener('click', async () => {
    const button = document.querySelector('#start-game');
    const status = document.querySelector('#setup-status');
    w.starting = true;
    button.disabled = true;
    button.textContent = 'Iniciant...';
    status.textContent = w.game?.gameType === 'carrera' ? 'Preparant la cursa...' : 'Preparant els cartrons...';
    try {
      await api(`/api/games/${id}/start`, json({}));
      location.href = adminUrl(`?admin=${encodeURIComponent(id)}`);
    } catch (error) {
      w.starting = false;
      render(w.game);
      status.textContent = error.message;
    }
  });
  if (poll.timer) clearInterval(poll.timer);
  poll.timer = setInterval(async () => {
    try {
      render(await api(`/api/games/${id}`));
    } catch {}
  }, 500);
}
