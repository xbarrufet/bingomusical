// Entrada /smarttv: codi de vinculació i vista de la partida amb controls.
import { api } from '/js/core/api.js';
import { app } from '/js/core/env.js';
import { screenView } from '/js/screen/screen.js';

// Entrada /smarttv: la TV mostra un codi, l'organitzador el vincula des del panell i la TV passa a mostrar la partida amb controls.
export async function smartTvView() {
  const storageKey = 'bingo-tv-session';
  const startFresh = new URLSearchParams(location.search).get('new') === '1';
  // Pestanya llençada des del panell: sessió pròpia a sessionStorage, sense tocar la vinculació d'una altra TV.
  const autopair = new URLSearchParams(location.search).get('autopair') === '1' && Boolean(window.opener);
  const store = autopair ? sessionStorage : localStorage;
  const stored = () => { try { return JSON.parse(store.getItem(storageKey) || 'null'); } catch { return null; } };
  const forget = () => store.removeItem(storageKey);
  if (startFresh) forget();
  let sentCode = '';
  const readStatus = async tv => { try { return await api(`/api/tv/sessions/${encodeURIComponent(tv.sessionId)}`, { headers: { 'X-TV-Secret': tv.secret } }); } catch { return null; } };
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const paint = (code, text = '') => {
    if (!document.querySelector('#tv-code')) app.innerHTML = '<main class="tv-pair"><section class="tv-pair-card"><div class="eyebrow">Bingo Musical · Pantalla de TV</div><h1>Vincula aquesta pantalla</h1><div class="tv-pair-code" id="tv-code" aria-live="polite"></div><p class="tv-pair-help">Escriu aquest codi a «Monitor a la SmartTV» al panell de control de la partida.</p><p class="tv-pair-status" id="tv-status" role="status"></p></section></main>';
    document.querySelector('#tv-code').textContent = code || '······';
    document.querySelector('#tv-status').textContent = text;
  };
  let tv = stored();
  let status = tv ? await readStatus(tv) : null;
  // Sense connexió amb una vinculació guardada: es conserva i es reintenta, perquè no és una revocació.
  while (tv && !status) { paint('', 'Sense connexió amb el servidor. Reintentant…'); await wait(3000); status = await readStatus(tv); }
  for (;;) {
    if (!tv || !status || status.status === 'expired') {
      try {
        const session = await api('/api/tv/sessions', { method: 'POST' });
        tv = { sessionId: session.sessionId, secret: session.secret };
        store.setItem(storageKey, JSON.stringify(tv));
        status = { status: 'pending', code: session.code };
      } catch { paint('', 'Sense connexió amb el servidor. Reintentant…'); await wait(3000); continue; }
    }
    if (status.status === 'paired' || status.status === 'finished') break;
    paint(status.code);
    if (autopair && status.code !== sentCode) { sentCode = status.code; window.opener.postMessage({ type: 'tv-pair-code', code: status.code }, location.origin); }
    await wait(2000);
    const next = await readStatus(tv);
    if (next) status = next;
  }
  // La vinculació acabada és només de lectura i es manté per mostrar resultats. Si es revoca o desapareix, es demana un codi nou.
  const watch = setInterval(async () => { const next = await readStatus(tv); if (next && next.status === 'expired') { clearInterval(watch); forget(); location.reload(); } }, 3000);
  try { await screenView(status.gameId, tv); }
  catch { app.innerHTML = '<main class="tv-pair"><section class="tv-pair-card"><h1>No s’ha pogut obrir la partida</h1><p class="tv-pair-help">Reintentant…</p></section></main>'; setTimeout(() => location.reload(), 3000); }
}
