// Graella de números del Bingo/Descobriment: els revelats es veuen marcats (cercle rosa);
// un de nou parpelleja 5 s (un canvi per segon) fins quedar marcat.
import { isRoundRevealed } from '/js/core/format.js';

const GAP = 6;
const BLINK_TICKS = 5;

export const playedGridHtml = () => `
  <div class="screen-played-zone is-full" id="screen-played-zone">
    <div class="eyebrow" id="screen-played-title">Cançons que ja han sortit</div>
    <div class="screen-played" id="screen-played"></div>
  </div>`;

export function createPlayedGrid() {
  let known = null;
  let total = -1;
  const blinking = new Map();

  const box = () => document.querySelector('#screen-played');
  const numberOf = round => String(round.playlistNumber);

  // Tots els números han de ser visibles sense scroll: es tria la cel·la més gran que hi càpiga.
  const fit = () => {
    const grid = box();
    if (!grid || !grid.clientWidth || !grid.clientHeight || !grid.children.length) return;
    const { clientWidth: width, clientHeight: height } = grid;
    const count = grid.children.length;
    const columnsFor = size => Math.max(1, Math.floor((width + GAP) / (size + GAP)));
    const fits = size => {
      const rows = Math.ceil(count / columnsFor(size));
      return rows * size + (rows - 1) * GAP <= height;
    };
    let best = 12;
    for (let size = Math.min(width, height); size >= 12; size--) {
      if (fits(size)) {
        best = size;
        break;
      }
    }
    Object.assign(grid.style, {
      gridTemplateColumns: `repeat(${columnsFor(best)}, ${best}px)`,
      gridAutoRows: `${best}px`,
      gap: `${GAP}px`,
      fontSize: `${Math.max(9, best * 0.46)}px`,
      overflow: 'hidden',
      justifyContent: 'center',
      alignContent: 'start'
    });
    grid.querySelectorAll('.screen-played-number').forEach(el => {
      el.style.width = `${best}px`;
      el.style.height = `${best}px`;
    });
  };
  window.addEventListener('resize', fit);

  const blink = (grid, number) => {
    let ticks = 0;
    const timer = setInterval(() => {
      ticks++;
      grid.querySelector(`[data-number="${number}"]`)?.classList.toggle('is-marked', ticks % 2 === 1);
      if (ticks >= BLINK_TICKS) {
        clearInterval(timer);
        blinking.delete(number);
      }
    }, 1000);
    blinking.set(number, timer);
  };

  const paintTitle = (data, doneCount) => {
    const title = document.querySelector('#screen-played-title');
    if (!title) return;
    const waiting = data.status === 'playing' && (!data.round || isRoundRevealed(data.round));
    title.textContent = waiting ? 'Esperant la cançó…' : `Cançons que ja han sortit · ${doneCount} de ${total}`;
  };

  return function paint(data) {
    const grid = box();
    if (!grid) return;
    const done = new Set(data.rounds.filter(round => round.song).map(numberOf));
    const count = Number(data.maxSongs) || 0;
    if (count !== total) {
      total = count;
      grid.innerHTML = Array.from(
        { length: count },
        (_, i) => `<span class="screen-played-number" data-number="${i + 1}">${i + 1}</span>`
      ).join('');
    }
    paintTitle(data, done.size);
    if (known) done.forEach(number => !known.has(number) && !blinking.has(number) && blink(grid, number));
    known = done;
    fit();
    grid.querySelectorAll('.screen-played-number').forEach(el => {
      if (!blinking.has(el.dataset.number)) el.classList.toggle('is-marked', done.has(el.dataset.number));
    });
  };
}
