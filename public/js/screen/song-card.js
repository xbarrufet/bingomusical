// Fitxa de la cançó revelada, comuna a tots els jocs: portada, títol, artista, any i, opcionalment, número o nota.
import { esc } from '/js/core/format.js';

const TEXT_SELECTOR = '.screen-song-text b, .screen-song-text strong, .screen-song-text small';

export function songCardHtml({ image = '', title = '', artist = '', year = '', note = '', number = '' }) {
  const cover = image ? `<img src="${esc(image)}" alt="" />` : '';
  const yearHtml = year ? `<small class="screen-song-year">${esc(year)}</small>` : '';
  const noteHtml = note ? `<small class="screen-song-year">${esc(note)}</small>` : '';
  const numberHtml = number ? `<div class="screen-song-number" aria-label="Número de cançó">${esc(number)}</div>` : '';
  return `${cover}<div class="screen-song-text"><b>${esc(title)}</b><strong>${esc(artist)}</strong>${yearHtml}${noteHtml}</div>${numberHtml}`;
}

const shrink = el => {
  el.style.fontSize = `${parseFloat(getComputedStyle(el).fontSize) * 0.92}px`;
};

// Redueix la font de títol, intèrpret i any si no hi caben (TV): detecta desbordament horitzontal, vertical o text tallat.
export function fitSongCard() {
  const card = document.querySelector('#screen-reveal');
  const items = [...document.querySelectorAll(TEXT_SELECTOR)];
  if (!card || !items.length) return;
  items.forEach(el => {
    el.style.fontSize = '';
  });
  // El text està centrat: si desborda, ho fa per dalt i per baix i scrollHeight no ho detecta. Es mesura l'alçada real de cada línia.
  const gap = parseFloat(getComputedStyle(items[0].parentElement).rowGap) || 0;
  const needed = () => items.reduce((total, el) => total + el.getBoundingClientRect().height, 0) + gap * (items.length - 1);
  const clipped = el => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;
  items.forEach(el => {
    for (let i = 0; i < 30 && clipped(el); i++) shrink(el);
  });
  for (let i = 0; i < 40 && needed() > card.clientHeight - 12; i++) items.forEach(shrink);
}

export function watchSongCard() {
  const card = document.querySelector('#screen-reveal');
  if (card) new MutationObserver(fitSongCard).observe(card, { childList: true, subtree: true });
  window.addEventListener('resize', fitSongCard);
}
