// Cartró de Bingo del jugador (marcatge i polling).
import { api } from '/js/core/api.js';
import { renderFinished } from '/js/core/dom.js';
import { app } from '/js/core/env.js';
import { esc } from '/js/core/format.js';
import { poll, state } from '/js/core/state.js';
import { renderHitsterPlayer } from '/js/player/hitster-player.js';
import { createSongPanel } from '/js/player/song-panel.js';

export function renderCard(id) {
  if (['hitster-bso', 'hitster-music', 'hitster-custom'].includes(state.game.gameType)) return renderHitsterPlayer(id);
  const cardFields = state.game.cardFields || ['number', 'title', 'artist'];
  const renderCell = c => {
    if (c.empty) return '<div class="cell empty" aria-label="Casella comodí" role="img"></div>';
    const content = [
      cardFields.includes('number') ? `<span class="cell-number">${esc(c.number)}</span>` : '',
      cardFields.includes('title') ? `<span class="song-title">${esc(c.title)}</span>` : '',
      cardFields.includes('artist') ? `<span class="song-artist">${esc(c.artist)}</span>` : ''
    ].join('');
    return `<button class="cell ${c.marked ? 'marked' : ''}" type="button" data-cell="${c.id}" aria-pressed="${Boolean(c.marked)}">${content}</button>`;
  };
  const last = state.game.drawn?.at(-1);
  const currentHtml = `<section class="mobile-current" aria-live="polite"><span class="current-label">Cançó actual</span><b>${last ? esc(last.title || `Número ${last.playlistNumber || last.number}`) : 'Preparats?'}</b><span>${last ? esc(last.artist || 'Marca-la si és al teu cartró') : 'Quan comenci la partida, apareixerà aquí.'}</span></section>`;
  const cardHtml = `${currentHtml}<section class="card-sheet"><div class="bingo-grid" id="bingo-grid" style="--bingo-columns:${esc(state.card.columns)};--bingo-rows:${esc(state.card.rows)}">${state.card.cells.map(renderCell).join('')}</div><p class="card-legend" aria-label="Llegenda"><span>○ Disponible</span><span>✓ Marcada</span><span>★ Comodí</span></p></section>`;
  const hasSongs = Boolean(state.game.playlistDisplay?.show);
  // Amb la llista activada, el cartró té un botó a dalt a la dreta que obre la llista de cançons com a capa a sobre.
  app.innerHTML = `<main class="mobile-page card-page">${hasSongs ? '<button class="pane-toggle" type="button" id="to-list" aria-label="Veure la llista de cançons" title="Veure la llista de cançons">\u2630</button><section class="song-overlay" id="song-overlay" hidden><button class="pane-toggle" type="button" id="to-card" aria-label="Tornar al cartró" title="Tornar al cartró">\u25A6</button></section>' : ''}${cardHtml}</main>`;
  if (hasSongs) {
    const overlay = document.querySelector('#song-overlay'); const toList = document.querySelector('#to-list');
    const panel = createSongPanel(id); overlay.append(panel.el);
    const setList = visible => { overlay.hidden = !visible; toList.hidden = visible; if (visible) panel.start(); else panel.stop(); };
    toList.addEventListener('click', () => setList(true));
    document.querySelector('#to-card').addEventListener('click', () => setList(false));
  }
  const joinToken = sessionStorage.getItem(`bingo-token-${id}`);
  document.querySelectorAll('.cell[data-cell]').forEach(cell => cell.addEventListener('click', async () => {
    const cellData = state.card.cells.find(item => item.id === cell.dataset.cell);
    if (!cellData) return;
    const marked = !cellData.marked;
    cellData.marked = marked;
    cell.classList.toggle('marked', marked);
    cell.setAttribute('aria-pressed', String(marked));
    try { await api(`/api/games/${id}/mark`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({playerId:state.player.id, joinToken, cellId:cellData.id, marked})}); } catch { cellData.marked = !marked; cell.classList.toggle('marked', !marked); cell.setAttribute('aria-pressed', String(!marked)); }
  }));
  poll.timer = setInterval(async () => { try { state.game = await api(`/api/games/${id}?view=player`); if (state.game.status === 'finished') return renderFinished(); await api(`/api/games/${id}/heartbeat`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({playerId:state.player.id, joinToken})}); } catch {} }, 1500);
}
