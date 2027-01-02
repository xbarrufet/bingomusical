// Vista del jugador: entrada a la sala, espera i arrencada del cartró.
import { api } from '/js/core/api.js';
import { exitButton, liveMessage, renderFinished, setButtonFeedback } from '/js/core/dom.js';
import { app, room } from '/js/core/env.js';
import { esc } from '/js/core/format.js';
import { poll, state } from '/js/core/state.js';
import { renderCard } from '/js/player/card.js';
import { scanRoomQr } from '/js/player/scan-qr.js';
import { songListView } from '/js/player/song-panel.js';

export async function mobileView(id = '', playerName = new URLSearchParams(location.search).get('name') || '') {
  const savedPlayer = id && sessionStorage.getItem(`bingo-player-${id}`);
  if (id && savedPlayer) {
    try {
      const game = await api(`/api/games/${id}?view=player&playerId=${encodeURIComponent(savedPlayer)}`);
      if (game.status === 'finished') {
        forgetRoom(id);
        // Enllaç explícit (?room=) a una sala tancada: es mostra el missatge. Sala només recordada: es torna a l'entrada.
        if (room) return renderFinished('player', game.finalResults, game.playerOutcome);
        id = ''; // en tornar a l'entrada, el camp de sala ha de quedar en blanc
      } else if (game.players.some(p => p.id === savedPlayer)) {
        const joined = await api(`/api/games/${id}/join`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({playerId:savedPlayer, joinToken:sessionStorage.getItem(`bingo-token-${id}`)})});
        sessionStorage.setItem(`bingo-token-${id}`, joined.joinToken); state.player = joined.player; state.card = joined.card; state.game = joined.game; sessionStorage.setItem(ACTIVE_ROOM_KEY, id);
        await renderJoined(id, joined);
        return;
      }
    } catch { sessionStorage.removeItem(`bingo-player-${id}`); sessionStorage.removeItem(`bingo-token-${id}`); sessionStorage.removeItem(ACTIVE_ROOM_KEY); }
  }
  const hostParts = location.hostname.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/)?.slice(1).map(Number);
  const isLocal192168 = Boolean(hostParts && hostParts.every(part => part <= 255) && hostParts[0] === 192 && hostParts[1] === 168);
  const canScanQr = !isLocal192168;
  const scanButton = canScanQr ? '<button class="button secondary" type="button" id="scan-qr">Escaneja QR</button>' : '';
  const joinLead = canScanQr ? 'Escaneja el codi QR de la pantalla o introdueix el codi de sala i el teu nom.' : 'Introdueix el codi de sala i el teu nom.';
  app.innerHTML = `<main class="mobile-page mobile-join-page" data-game-state="join"><div class="join-topline"><img class="join-logo" src="/imgs/bingo_logo_icon.png" alt="Bingo Musical" /><span class="join-player-tag">PLAYER</span></div><h1 class="mobile-title">Entra a la<br><span>sala.</span></h1><p class="join-lead">${joinLead}</p><form id="join-form" class="join-form"><label for="room-code">Codi de sala</label><div class="room-field"><input id="room-code" name="room" maxlength="12" autocomplete="off" autocapitalize="characters" placeholder="Ex. A1B2C3" value="${esc(String(id).toUpperCase())}" required />${scanButton}</div><label for="player-name">Nom del jugador</label><input id="player-name" name="name" maxlength="32" autocomplete="name" placeholder="Ex. Laia" value="${esc(playerName)}" required autofocus /><button class="button primary" type="submit">Entrar a la sala</button><p id="join-status" class="live-message" role="status" aria-live="polite"></p></form><div id="mobile-error" role="alert" aria-live="assertive"></div></main>`;
  const checkRoom = async code => { const error = document.querySelector('#mobile-error'); error.innerHTML = ''; if (!code) return; try { await api(`/api/games/${encodeURIComponent(code)}?view=player`); liveMessage('#join-status', 'Sala trobada. Ara escriu el teu nom.', 'success'); } catch (failure) { error.innerHTML = `<div class="notice notice-error">${esc(failure.message)}</div>`; liveMessage('#join-status', 'Revisa el codi de sala.'); } };
  checkRoom(String(id).trim().toUpperCase());
  document.querySelector('#scan-qr')?.addEventListener('click', () => scanRoomQr(async code => { if (await songListView(code)) return; document.querySelector('#room-code').value = code; checkRoom(code); document.querySelector('#player-name').focus(); }));
  document.querySelector('#join-form').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget; const button = form.querySelector('button[type="submit"]'); const roomCode = form.room.value.trim().toUpperCase(); const name = form.name.value.trim();
    setButtonFeedback(button, 'pending', 'Entrant…'); document.querySelector('#mobile-error').innerHTML = ''; liveMessage('#join-status', 'Connectant amb la sala…');
    try {
      const joined = await api(`/api/games/${encodeURIComponent(roomCode)}/join`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({name})});
      sessionStorage.setItem(`bingo-player-${roomCode}`, joined.player.id); sessionStorage.setItem(`bingo-token-${roomCode}`, joined.joinToken); sessionStorage.setItem(ACTIVE_ROOM_KEY, roomCode); state.player = joined.player; state.card = joined.card; state.game = joined.game;
      await renderJoined(roomCode, joined);
    } catch (error) { if (/finalitzada/i.test(error.message)) return renderFinished(); setButtonFeedback(button, 'error', 'Torna-ho a provar'); document.querySelector('#mobile-error').innerHTML = `<div class="notice notice-error">${esc(error.message)}</div>`; liveMessage('#join-status', 'No s’ha pogut entrar a la sala.'); }
  });
  if (room && new URLSearchParams(location.search).has('name')) document.querySelector('#join-form').requestSubmit();
}

// Sala activa d'aquesta pestanya: permet recuperar la partida en refrescar /player sense ?room=.
const ACTIVE_ROOM_KEY = 'bingo-active-room';
// Oblida la sala d'aquesta pestanya (jugador, token i sala activa) perquè no es torni a recuperar.
function forgetRoom(id) { sessionStorage.removeItem(`bingo-player-${id}`); sessionStorage.removeItem(`bingo-token-${id}`); sessionStorage.removeItem(ACTIVE_ROOM_KEY); }

export async function playerHome() { await mobileView(room || sessionStorage.getItem(ACTIVE_ROOM_KEY) || ''); }

async function renderJoined(id, joined) {
  if (joined.game?.gameType === 'carrera' && joined.game.status === 'playing') {
    const { renderCarreraPlayer } = await import('/js/player/carrera-player.js');
    return renderCarreraPlayer(id, joined.game);
  }
  if (joined.card) return renderCard(id);
  return renderWaiting(id);
}

function renderWaiting(id) {
  app.innerHTML = `<main class="mobile-page mobile-waiting" data-game-state="lobby"><div class="waiting-brand"><img src="/imgs/bingo_logo_icon.png" alt="" /><span>Bingo <em>Musical</em></span></div><div class="eyebrow">Sala ${esc(id)} · Entrada confirmada</div><h1 class="mobile-title"><span>${esc(state.player.name)}</span>, ets dins.</h1><p class="waiting-copy">La teva entrada està confirmada. Mantén aquesta pantalla oberta i espera que l’organitzador faci sonar la primera cançó.</p><div class="waiting-state" role="status" aria-live="polite"><span class="player-dot connected"></span>Connectat · Esperant l’inici</div><div class="waiting-loader" aria-hidden="true"><i></i><i></i><i></i></div>${exitButton()}</main>`;
  const joinToken = sessionStorage.getItem(`bingo-token-${id}`);
  poll.timer = setInterval(async () => { try { const next = await api(`/api/games/${id}?view=player&playerId=${encodeURIComponent(state.player.id)}`); state.game = next; if (next.status === 'finished') return renderFinished('player', next.finalResults, next.playerOutcome); await api(`/api/games/${id}/heartbeat`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({playerId:state.player.id, joinToken})}); if (next.status === 'playing') { const joined = await api(`/api/games/${id}/join`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({playerId:state.player.id, joinToken})}); state.player = joined.player; state.card = joined.card; state.game = joined.game; clearInterval(poll.timer); await renderJoined(id, joined); } } catch {} }, 500);
}
