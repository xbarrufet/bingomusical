// Llista de cançons de només lectura (swipe del cartró i pàgina pública de Descobriment).
import { api } from '/js/core/api.js';
import { brand } from '/js/core/dom.js';
import { app } from '/js/core/env.js';
import { esc } from '/js/core/format.js';
import { poll } from '/js/core/state.js';

// Pantalla de llista del player: llista de cançons de només lectura. Només fa polling mentre està visible (start/stop).
export function createSongPanel(id) {
  const el = document.createElement('div'); el.className = 'song-panel';
  el.innerHTML = '<div class="song-body"></div>';
  const body = el.querySelector('.song-body');
  let timer = null; let key = null; let request = 0; let painted = '';
  const paint = html => { html = `<h1 class="mobile-title">Llista de <span>cançons.</span></h1>${html}`; if (html === painted) return; painted = html; body.innerHTML = html; };
  const refresh = async () => {
    const mine = ++request;
    try {
      const game = await api(`/api/games/${encodeURIComponent(id)}?view=player`);
      const next = `${game.status}:${game.rounds.length}:${game.round?.status}`;
      if (next === key) return;
      const data = await api(`/api/games/${encodeURIComponent(id)}/songs`);
      if (mine !== request) return;
      key = next;
      paint(`${data.status === 'finished' ? '<p class="sub"><b>La partida ha acabat.</b></p>' : ''}${data.songs.length ? `<ol class="song-list">${data.songs.map(song => `<li><b>${esc(song.number)}</b><span>${esc(song.title)}</span><small>${esc(song.artist)}</small></li>`).join('')}</ol>` : '<p class="sub">Encara no s’ha descobert cap cançó.</p>'}`);
      if (data.status === 'finished') stop();
    } catch (error) { if (mine !== request) return; key = null; paint(`<p class="sub">${esc(error.message || 'La llista no està disponible')}</p>`); }
  };
  const stop = () => { if (timer) clearInterval(timer); timer = null; };
  const start = () => { stop(); refresh(); timer = setInterval(() => { if (!el.isConnected) return stop(); refresh(); }, 5000); };
  return { el, start, stop };
}

// Pàgina pública de Descobriment (QR de la TV): llista de cançons de només lectura. Retorna fals si la partida no és de Descobriment.
export async function songListView(id) {
  let game;
  try { game = await api(`/api/games/${encodeURIComponent(id)}?view=player`); } catch { return false; }
  if (game.gameType !== 'discovery') return false;
  document.title = 'Cançons · Bingo Musical';
  if (poll.timer) clearInterval(poll.timer);
  const panel = createSongPanel(id);
  app.innerHTML = `<main class="mobile-page"><section class="panel">${brand()}</section></main>`;
  app.querySelector('.panel').appendChild(panel.el);
  panel.start();
  return true;
}
