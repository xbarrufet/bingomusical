// Descàrrega de lletres per lots amb comptador; no bloqueja mai l'inici de la partida.
import { api } from '/js/core/api.js';
import { esc } from '/js/core/format.js';
import { runLyricsPrefetch } from '/js/lyrics-prefetch.js';
import { json } from '/js/admin/wizard/ui.js';

let currentRun = 0;

function progressHtml(p, percent, notes) {
  const finished = p.done >= p.total;
  return `<div class="lyrics-progress-head"><span>${finished ? 'Lletres llestes' : 'Lletres'}</span><b>${p.done}/${p.total}</b></div><div class="lyrics-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${
    p.total
  }" aria-valuenow="${p.done}"><i style="width:${percent}%"></i></div>${notes ? `<small>${esc(notes)}</small>` : ''}`;
}

export async function prefetchLyrics(id, mode) {
  const box = document.querySelector('#lyrics-progress');
  const run = ++currentRun;
  if (!box || mode === 'off') return;
  const isCurrent = () => run === currentRun && document.querySelector('#lyrics-progress') === box;
  box.hidden = false;
  box.innerHTML = '<div class="lyrics-progress-head"><span>Lletres: preparant…</span></div>';
  let timedBatches = 0;
  let timedMs = 0;
  let timedSongs = 0;
  const paint = p => {
    const percent = p.total ? Math.round((p.done * 100) / p.total) : 0;
    const finished = p.done >= p.total;
    if (p.fetched > 0) {
      timedBatches++;
      timedMs += p.tookMs;
      timedSongs += p.fetched;
    }
    const seconds = !finished && timedBatches >= 2 && timedSongs ? Math.max(1, Math.ceil(((timedMs / timedSongs) * p.pending) / 1000)) : 0;
    const notes = [seconds ? `Falten ~${seconds} s` : '', p.missing ? `${p.missing} sense lletra` : ''].filter(Boolean).join(' · ');
    box.innerHTML = progressHtml(p, percent, notes);
  };
  // Espera amb compte enrere visible; es talla si arriba una precàrrega nova o es canvia de pantalla.
  const waitWithCountdown = async ms => {
    const until = Date.now() + ms;
    while (isCurrent() && Date.now() < until) {
      const head = box.querySelector('.lyrics-progress-head span');
      if (head) head.textContent = `Lletres en pausa (LRCLIB) · ${Math.max(1, Math.ceil((until - Date.now()) / 1000))} s`;
      await new Promise(resolve => setTimeout(resolve, Math.min(1000, Math.max(50, until - Date.now()))));
    }
  };
  try {
    await runLyricsPrefetch({
      fetchBatch: offset => api(`/api/games/${id}/lyrics/prefetch`, json({ offset })),
      onProgress: (progress, { empty } = {}) => {
        if (empty) box.hidden = true;
        else paint(progress);
      },
      onPause: () => {},
      wait: waitWithCountdown,
      isCurrent
    });
  } catch (error) {
    if (run === currentRun)
      box.innerHTML = `<div class="lyrics-progress-head"><span>Lletres no disponibles</span></div><small>${esc(error.message)}. Pots començar igualment.</small>`;
  }
}
