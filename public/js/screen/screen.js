// Pantalla pública de la partida (?screen=<id>) i vista de la Smart TV vinculada.
import { api } from '/js/core/api.js';
import { auth } from '/js/core/auth.js';
import { loadScript, renderFinished } from '/js/core/dom.js';
import { app } from '/js/core/env.js';
import { esc, gameStateLabel } from '/js/core/format.js';
import { poll } from '/js/core/state.js';
import { hitsterScreenView } from '/js/screen/hitster-screen.js';
import { mountTvControls } from '/js/screen/tv-controls.js';

export async function screenView(id, tv = null) {
  document.title = 'Screen · Bingo Musical';
  const initial = await api(`/api/games/${id}?view=screen`);
  if (['hitster-bso', 'hitster-custom'].includes(initial.gameType)) return hitsterScreenView(id, tv);
  const discovery = initial.gameType === 'discovery';
  const karaoke = initial.gameType === 'karaoke';
  const showList = discovery && initial.playlistDisplay?.show;
  const bingo = !discovery && !karaoke;
  const network = await api('/api/network');
  const isLocalhost = ['localhost', '127.0.0.1', '::1'].includes(location.hostname);
  const joinBase = isLocalhost ? network.origin : location.origin;
  const joinUrl = `${joinBase}/player?room=${encodeURIComponent(id)}`;
  let qrSvg = '';
  if (!discovery) {
    await loadScript('/vendor/qrcode.js');
    const qr = qrcode(0, 'M'); qr.addData(joinUrl); qr.make();
    qrSvg = qr.createSvgTag({ cellSize: 8, margin: 2, scalable: true, alt: discovery ? 'QR per veure la llista de cançons' : karaoke ? 'QR per unir-se al karaoke' : 'QR per unir-se a la partida' });
  }
  app.innerHTML = `<main class="screen-page" data-game-state="${esc(initial.status)}"><section class="screen-layout"><div class="screen-status"><div class="screen-state-label" id="screen-state-label" role="status" aria-live="polite">${esc(gameStateLabel(initial.status))}</div><div class="screen-reveal" id="screen-reveal"><span>La cançó sonarà aquí</span><b>Esperant la següent cançó…</b></div><div class="screen-lyrics-zone"><div class="screen-lyrics" id="screen-lyrics" aria-live="off" hidden></div>${showList ? '<div class="screen-songlist" id="screen-songlist" hidden></div>' : ''}</div>${!karaoke && tv ? '<div class="screen-sync-box" id="screen-sync-box"></div>' : ''}</div><div class="screen-qr${karaoke ? ' is-karaoke' : ''}">${discovery ? '' : `<div class="screen-qr-head" id="screen-qr-head"><div class="eyebrow">${discovery ? 'Llista de cançons' : karaoke ? 'Uneix-te al karaoke' : 'Uneix-te a la partida'}</div><div class="screen-qr-code">${qrSvg}</div><strong>${discovery ? 'Escaneja per veure la llista de cançons' : karaoke ? 'Escaneja per fer peticions' : 'Escaneja per triar el teu nom'}</strong><div class="join-url">${esc(joinUrl)}</div>${!discovery || karaoke ? `<div class="screen-room-code">Codi de sala <b>${esc(id)}</b></div>` : ''}</div>`}${bingo || discovery ? `<div class="screen-played-zone${discovery ? ' is-full' : ''}" id="screen-played-zone"${discovery ? '' : ' hidden'}><div class="eyebrow" id="screen-played-title">Cançons que ja han sortit</div><div class="screen-played" id="screen-played"></div></div>` : ''}${discovery ? '' : `<div class="screen-players-zone"><div class="eyebrow" id="screen-zone-title">${discovery ? 'Cançons descobertes' : karaoke ? 'Cua de peticions' : 'Jugadors connectats'}</div><div class="screen-players${karaoke ? ' is-queue' : bingo ? ' is-vertical' : ''}" id="screen-players"></div></div>`}${!karaoke && tv ? `<div class="screen-controls">${bingo ? '<div id="screen-start-box"><button class="button primary tv-start-button" id="screen-start" type="button">Començar partida</button></div>' : ''}<div id="screen-play-box"></div></div>` : ''}</div></section></main>`;
  // Redueix la font de títol, intèrpret i any si no hi caben (TV): detecta desbordament horitzontal, vertical o text tallat.
  const fitSong = () => {
    const reveal = document.querySelector('.screen-reveal'); const items = [...document.querySelectorAll('.screen-song-text b, .screen-song-text strong, .screen-song-text small')];
    if (!reveal || !items.length) return;
    const shrink = el => { el.style.fontSize = `${parseFloat(getComputedStyle(el).fontSize) * 0.92}px`; };
    items.forEach(el => { el.style.fontSize = ''; });
    // El text està centrat: si desborda, ho fa per dalt i per baix i scrollHeight no ho detecta. Es mesura l'alçada real de cada línia.
    const textBox = items[0].parentElement; const gap = parseFloat(getComputedStyle(textBox).rowGap) || 0;
    const needed = () => items.reduce((total, el) => total + el.getBoundingClientRect().height, 0) + gap * (items.length - 1);
    const available = () => reveal.clientHeight - 12;
    const clipped = el => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;
    items.forEach(el => { for (let i = 0; i < 30 && clipped(el); i++) shrink(el); });
    for (let i = 0; i < 40 && needed() > available(); i++) items.forEach(shrink);
  };
  const revealBox = document.querySelector('.screen-reveal');
  if (revealBox) new MutationObserver(fitSong).observe(revealBox, { childList: true, subtree: true });
  window.addEventListener('resize', fitSong);
  // Llista de números del bingo: els revelats es veuen marcats (cercle rosa); un de nou parpelleja 5 s (un canvi per segon) fins quedar marcat.
  let playedKnown = null; let playedTotal = -1; const blinking = new Map();
  const paintPlayed = data => {
    const box = document.querySelector('#screen-played'); if (!box) return;
    const done = new Set(data.drawn.filter(song => song.title).map(song => String(song.playlistNumber || song.number)));
    const total = Number(data.maxSongs) || 0;
    if (total !== playedTotal) { playedTotal = total; box.innerHTML = Array.from({ length: total }, (_, index) => `<span class="screen-played-number" data-number="${index + 1}">${index + 1}</span>`).join(''); }
    const title = document.querySelector('#screen-played-title'); const last = data.drawn.at(-1); const waiting = data.status === 'playing' && (!data.drawn.length || data.revealed); if (title) title.textContent = waiting ? 'Esperant la cançó…' : `Cançons que ja han sortit · ${done.size} de ${total}`;
    done.forEach(number => {
      if (playedKnown && !playedKnown.has(number) && !blinking.has(number)) {
        let ticks = 0; blinking.set(number, setInterval(() => { ticks++; box.querySelector(`[data-number="${number}"]`)?.classList.toggle('is-marked', ticks % 2 === 1); if (ticks >= 5) { clearInterval(blinking.get(number)); blinking.delete(number); } }, 1000));
      }
    });
    playedKnown = done;
    fitPlayed();
    box.querySelectorAll('.screen-played-number').forEach(el => { if (!blinking.has(el.dataset.number)) el.classList.toggle('is-marked', done.has(el.dataset.number)); });
  };
  // Tots els números han de ser visibles sense scroll: es tria la cel·la més gran que hi càpiga.
  const fitPlayed = () => {
    const box = document.querySelector('#screen-played'); if (!box || !box.clientWidth || !box.clientHeight) return;
    const count = box.children.length; if (!count) return;
    const gap = 6; const width = box.clientWidth; const height = box.clientHeight;
    let best = 12;
    for (let size = Math.min(width, height); size >= 12; size--) { const cols = Math.max(1, Math.floor((width + gap) / (size + gap))); const rows = Math.ceil(count / cols); if (rows * size + (rows - 1) * gap <= height) { best = size; break; } }
    const cols = Math.max(1, Math.floor((width + gap) / (best + gap)));
    box.style.gridTemplateColumns = `repeat(${cols}, ${best}px)`; box.style.gridAutoRows = `${best}px`; box.style.gap = `${gap}px`; box.style.fontSize = `${Math.max(9, best * 0.46)}px`; box.style.overflow = 'hidden'; box.style.justifyContent = 'center'; box.style.alignContent = 'start';
    box.querySelectorAll('.screen-played-number').forEach(el => { el.style.width = `${best}px`; el.style.height = `${best}px`; });
  };
  window.addEventListener('resize', fitPlayed);
  // Botó «Començar partida» (només a la TV vinculada): visible a la sala d'espera i actiu amb almenys un jugador connectat.
  let starting = false; let startFocused = false;
  const paintStart = data => {
    const box = document.querySelector('#screen-start-box'); const button = document.querySelector('#screen-start'); if (!box || !button) return;
    const lobby = data.status === 'lobby'; const connected = data.players.filter(player => player.connected).length;
    box.style.display = lobby ? '' : 'none';
    if (starting) return;
    button.disabled = connected === 0;
    button.textContent = connected ? `Començar partida · ${connected} ${connected === 1 ? 'jugador' : 'jugadors'}` : 'Esperant jugadors';
    if (lobby && connected && !startFocused) { startFocused = true; button.focus(); }
  };
  document.querySelector('#screen-start')?.addEventListener('click', async event => {
    const button = event.currentTarget; starting = true; button.disabled = true; button.textContent = 'Iniciant…';
    try { await api(`/api/games/${id}/start`, { method: 'POST', headers: { 'X-TV-Session': tv.sessionId, 'X-TV-Secret': tv.secret } }); }
    catch (error) { alert(error.message); }
    finally { starting = false; }
  });
  const render = data => { if (data.status === 'finished') return renderFinished('screen'); document.querySelector('.screen-page')?.setAttribute('data-game-state', data.status); document.querySelector('#screen-state-label').textContent = gameStateLabel(data.status); if (discovery) { paintPlayed(data); } else if (karaoke) { const queue = data.karaoke?.queue || []; document.querySelector('#screen-players').innerHTML = queue.length ? queue.map((item, index) => `<div class="screen-player screen-queue-item"><b>${index + 1}</b><span><strong>${esc(item.title)}</strong><small>${esc(item.artist)}</small><em>Demanada per ${esc(item.name)}</em></span></div>`).join('') : '<div class="screen-queue-empty">Cap petició. Escaneja el QR i fes la teva!</div>'; } else document.querySelector('#screen-players').innerHTML = data.players.map(p=>`<div class="screen-player"><span class="player-dot ${p.connected?'connected':''}"></span>${esc(p.name)}</div>`).join(''); if (bingo) { const lobby = data.status === 'lobby'; const head = document.querySelector('#screen-qr-head'); const zone = document.querySelector('#screen-played-zone'); const playersZone = document.querySelector('.screen-players-zone'); /* estils en línia: no depenen d'un CSS antic a la memòria cau de la TV */ if (head) { head.hidden = !lobby; head.style.display = lobby ? '' : 'none'; } if (playersZone) playersZone.style.display = lobby ? '' : 'none'; if (zone) { zone.hidden = lobby; zone.style.display = lobby ? 'none' : 'flex'; zone.style.flex = lobby ? '' : '1 1 0'; } paintStart(data); paintPlayed(data); } const last = data.drawn.at(-1); const reveal = document.querySelector('#screen-reveal'); if (data.status !== 'playing') { reveal.className = 'screen-reveal'; reveal.innerHTML = '<span>Sala preparada</span><b>Esperant l’inici…</b>'; } else if (data.revealed && last?.title) { reveal.className = 'screen-reveal revealed'; reveal.innerHTML = `${last.image ? `<img src="${esc(last.image)}" alt="" />` : ''}<div class="screen-song-text"><b>${esc(last.title)}</b><strong>${esc(last.artist)}</strong>${last.year && !karaoke ? `<small class="screen-song-year">${esc(last.year)}</small>` : ''}${karaoke && last.requestedBy ? `<small class="screen-song-year">Demanada per ${esc(last.requestedBy)}</small>` : ''}</div>${!karaoke && (last.playlistNumber || last.number) ? `<div class="screen-song-number" aria-label="Número de cançó">${esc(last.playlistNumber || last.number)}</div>` : ''}`; } else if (!karaoke && data.drawn.length && !data.revealed) { reveal.className = 'screen-reveal'; reveal.innerHTML = '<span>Cançó en marxa...</span>'; } else if (last?.title) { reveal.className = 'screen-reveal'; reveal.innerHTML = !karaoke ? '<span>Cançó en marxa...</span>' : '<span>Cançó en joc</span><b>Endevina-la!</b>'; } else { reveal.className = 'screen-reveal'; reveal.innerHTML = karaoke ? '<span>Karaoke</span><b>Escaneja el QR i demana la teva cançó!</b>' : '<span>Partida iniciada</span><b>Esperant la cançó…</b>'; } };
  const tvControls = tv ? mountTvControls(id, { 'X-TV-Session': tv.sessionId, 'X-TV-Secret': tv.secret }, !karaoke ? { panel: { actions: document.querySelector('#screen-play-box'), sync: document.querySelector('#screen-sync-box'), extra: () => [document.querySelector('#screen-start')] } } : {}) : auth.hasOrganizerSession() ? mountTvControls(id, {}, { syncOnly: true }) : null;
  // Lletra sincronitzada: es baixa un sol cop per cançó i el vers actiu es calcula amb el rellotge local.
  let lyricsData = null; let lyricsKey = ''; let lyricsRequest = 0; let clock = null; let paintedIndex = -2;
  const activeIndex = () => {
    if (!lyricsData?.synced) return -1;
    const elapsed = clock ? clock.elapsedMs + (clock.running ? performance.now() - clock.receivedAt : 0) : 0;
    let low = 0; let high = lyricsData.lines.length - 1; let result = -1;
    while (low <= high) { const middle = (low + high) >> 1; if (lyricsData.lines[middle].timeMs <= elapsed) { result = middle; low = middle + 1; } else high = middle - 1; }
    return result;
  };
  // Lletra sense temps: es mostra sencera en columnes, reduint el text fins que hi cap.
  let plainKey = '';
  const fitPlainLyrics = () => {
    const box = document.querySelector('#screen-lyrics'); const text = box?.querySelector('p');
    if (!box || box.hidden || !text || !box.clientHeight) return;
    const key = `${text.textContent.length}:${box.clientWidth}x${box.clientHeight}`;
    if (key === plainKey) return; plainKey = key;
    text.style.height = `${box.clientHeight - 12}px`; // marge perquè l'última línia de cada columna no quedi tallada
    let size = Math.min(40, Math.max(12, box.clientHeight / 9));
    for (; size > 9; size -= 1) { text.style.fontSize = `${size}px`; if (text.scrollWidth <= text.clientWidth + 1) break; }
  };
  window.addEventListener('resize', () => { plainKey = ''; fitPlainLyrics(); });
  // Karaoke, lletra sense temps: el text avança proporcionalment a la durada de la cançó (el desplaçament de sync l'adelanta o el retarda).
  const scrollPlainLyrics = box => {
    const scroller = box.querySelector('.plain-scroll'); const text = scroller?.firstElementChild; if (!text) return;
    const elapsed = clock ? clock.elapsedMs + (clock.running ? performance.now() - clock.receivedAt : 0) : 0;
    const progress = clock?.durationMs ? Math.min(1, Math.max(0, elapsed / clock.durationMs)) : 0;
    text.style.transform = `translateY(${-(Math.max(0, text.offsetHeight - scroller.clientHeight) * progress).toFixed(1)}px)`;
  };
  const paintLyricsBox = (force = false) => {
    const box = document.querySelector('#screen-lyrics'); if (!box) return;
    if (!lyricsData?.available) { if (!box.hidden) { box.hidden = true; box.innerHTML = ''; } paintedIndex = -2; return; }
    if (!lyricsData.synced) { if (box.hidden || force) { box.hidden = false; box.className = karaoke ? 'screen-lyrics is-plain is-karaoke' : 'screen-lyrics is-plain'; box.innerHTML = karaoke ? `<div class="plain-scroll"><p>${esc(lyricsData.plain)}</p></div><span class="lyrics-unsynced-badge">Lletra sense sincronitzar</span>` : `<p>${esc(lyricsData.plain)}</p>`; plainKey = ''; } if (karaoke) scrollPlainLyrics(box); else fitPlainLyrics(); return; }
    const index = activeIndex();
    if (!force && !box.hidden && index === paintedIndex) return;
    paintedIndex = index; box.hidden = false; box.className = 'screen-lyrics';
    const first = Math.max(0, index - 1);
    box.innerHTML = lyricsData.lines.slice(first, first + 4).map((line, offset) => `<p class="${first + offset === index ? 'is-current' : first + offset < index ? 'is-past' : ''}">${esc(line.text || '♪')}</p>`).join('');
  };
  // La llista ha de caber sencera a la zona: es redueix la lletra fins que totes les columnes hi càpiguen.
  let fitKey = '';
  const fitSongList = () => {
    const box = document.querySelector('#screen-songlist'); const ol = box?.querySelector('ol');
    if (!box || box.hidden || !ol) return;
    const key = `${ol.children.length}:${box.clientWidth}x${box.clientHeight}`;
    if (key === fitKey || !box.clientHeight) return; fitKey = key;
    ol.style.height = `${box.clientHeight}px`;
    let size = Math.min(30, Math.max(10, box.clientHeight / 16));
    for (; size > 8; size -= 0.5) { ol.style.fontSize = `${size}px`; if (ol.scrollWidth <= ol.clientWidth + 1) break; }
  };
  window.addEventListener('resize', () => { fitKey = ''; fitSongList(); });
  // La llista de cançons ocupa la zona de la lletra mentre no hi ha lletra per mostrar.
  const paintLyrics = (force = false) => {
    paintLyricsBox(force);
    const list = document.querySelector('#screen-songlist'); const box = document.querySelector('#screen-lyrics');
    if (list && box) list.hidden = !box.hidden || !list.innerHTML;
    fitSongList();
  };
  let songListKey = null; let songListRequest = 0;
  const refreshSongList = async data => {
    if (!showList) return;
    const key = initial.playlistDisplay.onlyDiscovered ? `d:${data.drawn.filter(song => song.title).length}` : 'all';
    if (key === songListKey) return; songListKey = key;
    const request = ++songListRequest;
    try {
      const result = await api(`/api/games/${id}/songs`);
      if (request !== songListRequest) return;
      const list = document.querySelector('#screen-songlist'); if (!list) return;
      list.innerHTML = result.songs.length ? `<ol>${result.songs.map(song => `<li><b>${esc(song.number)}</b> ${esc(song.title)} <small>${esc(song.artist)}</small></li>`).join('')}</ol>` : '<p class="screen-songlist-empty">Encara no s’ha descobert cap cançó.</p>';
      paintLyrics();
    } catch { songListKey = null; }
  };
  const refreshLyrics = async data => {
    clock = data.playback ? { elapsedMs: data.playback.elapsedMs, running: data.playback.running, receivedAt: performance.now(), durationMs: data.drawn.at(-1)?.durationMs || 0 } : null;
    const wanted = data.status === 'playing' && data.drawn.length && data.config?.lyrics !== 'off';
    const key = wanted ? `${data.drawn.length}:${data.revealed}` : '';
    if (key === lyricsKey) return; lyricsKey = key;
    const request = ++lyricsRequest;
    if (!wanted) { lyricsData = null; tvControls?.setLyricsSynced(false); paintLyrics(true); return; }
    let next = null; try { next = await api(`/api/games/${id}/lyrics`); } catch {}
    if (request !== lyricsRequest) return;
    lyricsData = next; tvControls?.setLyricsSynced(karaoke ? next?.available : next?.synced); paintLyrics(true);
  };
  const refresh = async () => { const data = await api(`/api/games/${id}?view=screen`); render(data); tvControls?.update(data); await refreshSongList(data); await refreshLyrics(data); };
  await refresh();
  setInterval(() => paintLyrics(), 200);
  poll.timer = setInterval(async () => { try { await refresh(); } catch {} }, 1200);
}
