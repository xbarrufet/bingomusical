// Zona de lletra de la TV: lletra sincronitzada, lletra sense temps (amb desplaçament a Karaoke)
// i llista de cançons de Descobriment, que ocupa la zona mentre no hi ha lletra per mostrar.
import { api } from '/js/core/api.js';
import { esc } from '/js/core/format.js';

export const lyricsZoneHtml = ({ showList = false } = {}) => `
  <div class="screen-lyrics" id="screen-lyrics" aria-live="off" hidden></div>
  ${showList ? '<div class="screen-songlist" id="screen-songlist" hidden></div>' : ''}`;

const PAINT_INTERVAL_MS = 200;
const VISIBLE_LINES = 4;

// `onLyricsKind(available)`: avisa els controls de la TV de si l'ajust de sincronització té sentit.
export function createLyricsZone({ id, karaoke = false, playlistDisplay = null, onLyricsKind = () => {} }) {
  const showList = Boolean(playlistDisplay?.show);
  let lyrics = null;
  let lyricsKey = '';
  let lyricsRequest = 0;
  let clock = null;
  let paintedIndex = -2;
  let plainKey = '';
  let listKey = null;
  let listRequest = 0;
  let fitKey = '';

  const elapsedMs = () => (clock ? clock.elapsedMs + (clock.running ? performance.now() - clock.receivedAt : 0) : 0);

  const activeIndex = () => {
    if (!lyrics?.synced) return -1;
    const elapsed = elapsedMs();
    let low = 0;
    let high = lyrics.lines.length - 1;
    let result = -1;
    while (low <= high) {
      const middle = (low + high) >> 1;
      if (lyrics.lines[middle].timeMs <= elapsed) {
        result = middle;
        low = middle + 1;
      } else high = middle - 1;
    }
    return result;
  };

  // Lletra sense temps: es mostra sencera en columnes, reduint el text fins que hi cap.
  const fitPlain = () => {
    const box = document.querySelector('#screen-lyrics');
    const text = box?.querySelector('p');
    if (!box || box.hidden || !text || !box.clientHeight) return;
    const key = `${text.textContent.length}:${box.clientWidth}x${box.clientHeight}`;
    if (key === plainKey) return;
    plainKey = key;
    text.style.height = `${box.clientHeight - 12}px`; // marge perquè l'última línia de cada columna no quedi tallada
    for (let size = Math.min(40, Math.max(12, box.clientHeight / 9)); size > 9; size -= 1) {
      text.style.fontSize = `${size}px`;
      if (text.scrollWidth <= text.clientWidth + 1) break;
    }
  };

  // Karaoke, lletra sense temps: el text avança proporcionalment a la durada de la cançó.
  const scrollPlain = box => {
    const scroller = box.querySelector('.plain-scroll');
    const text = scroller?.firstElementChild;
    if (!text) return;
    const progress = clock?.durationMs ? Math.min(1, Math.max(0, elapsedMs() / clock.durationMs)) : 0;
    text.style.transform = `translateY(${-(Math.max(0, text.offsetHeight - scroller.clientHeight) * progress).toFixed(1)}px)`;
  };

  const plainHtml = () =>
    karaoke
      ? `<div class="plain-scroll"><p>${esc(lyrics.plain)}</p></div><span class="lyrics-unsynced-badge">Lletra sense sincronitzar</span>`
      : `<p>${esc(lyrics.plain)}</p>`;

  const paintPlain = (box, force) => {
    if (box.hidden || force) {
      box.hidden = false;
      box.className = karaoke ? 'screen-lyrics is-plain is-karaoke' : 'screen-lyrics is-plain';
      box.innerHTML = plainHtml();
      plainKey = '';
    }
    if (karaoke) scrollPlain(box);
    else fitPlain();
  };

  const paintSynced = (box, force) => {
    const index = activeIndex();
    if (!force && !box.hidden && index === paintedIndex) return;
    paintedIndex = index;
    box.hidden = false;
    box.className = 'screen-lyrics';
    const first = Math.max(0, index - 1);
    const lines = lyrics.lines.slice(first, first + VISIBLE_LINES).map((line, offset) => {
      const state = first + offset === index ? 'is-current' : first + offset < index ? 'is-past' : '';
      return `<p class="${state}">${esc(line.text || '♪')}</p>`;
    });
    box.innerHTML = lines.join('');
  };

  const paintLyricsBox = force => {
    const box = document.querySelector('#screen-lyrics');
    if (!box) return;
    if (!lyrics?.available) {
      if (!box.hidden) {
        box.hidden = true;
        box.innerHTML = '';
      }
      paintedIndex = -2;
    } else if (lyrics.synced) paintSynced(box, force);
    else paintPlain(box, force);
  };

  // La llista ha de caber sencera a la zona: es redueix la lletra fins que totes les columnes hi càpiguen.
  const fitList = () => {
    const box = document.querySelector('#screen-songlist');
    const ol = box?.querySelector('ol');
    if (!box || box.hidden || !ol) return;
    const key = `${ol.children.length}:${box.clientWidth}x${box.clientHeight}`;
    if (key === fitKey || !box.clientHeight) return;
    fitKey = key;
    ol.style.height = `${box.clientHeight}px`;
    for (let size = Math.min(30, Math.max(10, box.clientHeight / 16)); size > 8; size -= 0.5) {
      ol.style.fontSize = `${size}px`;
      if (ol.scrollWidth <= ol.clientWidth + 1) break;
    }
  };

  const paint = (force = false) => {
    paintLyricsBox(force);
    const list = document.querySelector('#screen-songlist');
    const box = document.querySelector('#screen-lyrics');
    if (list && box) list.hidden = !box.hidden || !list.innerHTML;
    fitList();
  };

  const songListHtml = songs =>
    songs.length
      ? `<ol>${songs.map(song => `<li><b>${esc(song.number)}</b> ${esc(song.title)} <small>${esc(song.artist)}</small></li>`).join('')}</ol>`
      : '<p class="screen-songlist-empty">Encara no s’ha descobert cap cançó.</p>';

  const refreshSongList = async data => {
    if (!showList) return;
    const key = playlistDisplay.onlyDiscovered ? `d:${data.drawn.filter(song => song.title).length}` : 'all';
    if (key === listKey) return;
    listKey = key;
    const request = ++listRequest;
    try {
      const result = await api(`/api/games/${id}/songs`);
      const list = document.querySelector('#screen-songlist');
      if (request !== listRequest || !list) return;
      list.innerHTML = songListHtml(result.songs);
      paint();
    } catch {
      listKey = null;
    }
  };

  const refreshLyrics = async data => {
    clock = data.playback
      ? {
          elapsedMs: data.playback.elapsedMs,
          running: data.playback.running,
          receivedAt: performance.now(),
          durationMs: data.drawn.at(-1)?.durationMs || 0
        }
      : null;
    const wanted = data.status === 'playing' && data.drawn.length && data.config?.lyrics !== 'off';
    const key = wanted ? `${data.drawn.length}:${data.revealed}` : '';
    if (key === lyricsKey) return;
    lyricsKey = key;
    const request = ++lyricsRequest;
    if (!wanted) {
      lyrics = null;
      onLyricsKind(false);
      paint(true);
      return;
    }
    let next = null;
    try {
      next = await api(`/api/games/${id}/lyrics`);
    } catch {
      /* sense lletra */
    }
    if (request !== lyricsRequest) return;
    lyrics = next;
    onLyricsKind(karaoke ? next?.available : next?.synced);
    paint(true);
  };

  window.addEventListener('resize', () => {
    plainKey = '';
    fitKey = '';
    fitPlain();
    fitList();
  });
  setInterval(() => paint(), PAINT_INTERVAL_MS);

  return {
    async refresh(data) {
      await refreshSongList(data);
      await refreshLyrics(data);
    }
  };
}
