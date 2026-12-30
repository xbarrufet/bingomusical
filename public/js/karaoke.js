// Mode Karaoke: consola d'administració, pantalla del jugador i cerca compartida.
// Fitxer clàssic que comparteix els globals d'app.js (api, app, esc, state, ...); només té funcions, així que es pot carregar abans.
import { api } from '/js/core/api.js';
import { brand, hideLoading, renderFinished, showLoading } from '/js/core/dom.js';
import { adminUrl, app, isAdminPc } from '/js/core/env.js';
import { esc } from '/js/core/format.js';
import { poll, state } from '/js/core/state.js';
import { deviceSelectorHtml, mountDeviceSelector } from '/js/device-selector.js';
import { launchLinkedTv, pairTvDialog } from '/js/screen/pairing.js';

const KARAOKE_JSON = { 'Content-Type': 'application/json' };

const formatSyncOffset = ms => `${((ms || 0) / 1000).toFixed(1).replace('.', ',')} s`;

// Crea la sessió de Karaoke des de la portada: va a la consola.
export async function startKaraoke() {
  showLoading('Creant la sessió de Karaoke...');
  try {
    const game = await api('/api/games', { method: 'POST', headers: KARAOKE_JSON, body: JSON.stringify({ gameType: 'karaoke' }) });
    location.href = adminUrl(`?admin=${encodeURIComponent(game.id)}`);
  } catch (error) { hideLoading(); throw error; }
}

// Camp de cerca amb candidats. `request(trackId)` afegeix la cançó i retorna la vista nova; `blocked()` retorna el motiu
// pel qual ara no es pot afegir res (cua plena, ja en té una...) o ''. La lletra només es comprova en triar un candidat.
function karaokeSearch(container, { id, headers = {}, request, onChange, blocked = () => '' }) {
  container.innerHTML = '<div class="karaoke-search"><label class="karaoke-search-label" for="karaoke-q">Busca una cançó</label><input id="karaoke-q" type="search" autocomplete="off" spellcheck="false" placeholder="Títol o artista" /><p class="karaoke-search-msg" id="karaoke-msg" role="status"></p><ul class="karaoke-results" id="karaoke-results"></ul></div>';
  const input = container.querySelector('#karaoke-q'); const message = container.querySelector('#karaoke-msg'); const list = container.querySelector('#karaoke-results');
  let timer = null; let ticket = 0; let results = []; let adding = false; let lastReason = '';
  const say = (text, isError = false) => { message.textContent = text; message.classList.toggle('is-error', isError); };
  const paint = () => {
    if (adding) return; // no es repinta mentre es comprova la lletra d'una cançó
    const reason = blocked();
    list.innerHTML = results.map(item => `<li class="karaoke-result" data-id="${esc(item.id)}">${item.image ? `<img src="${esc(item.image)}" alt="" loading="lazy" />` : '<span class="karaoke-cover"></span>'}<span class="karaoke-result-text"><b>${esc(item.title)}</b><small>${esc(item.artist)}</small></span><button class="button primary" type="button" ${reason ? 'disabled' : ''}>Afegeix</button></li>`).join('');
    // El motiu del bloqueig es mostra mentre hi ha candidats i s'esborra quan deixa d'aplicar-se.
    if (results.length) { if (reason) say(reason); else if (message.textContent === lastReason) say(''); }
    lastReason = reason;
  };
  const search = async () => {
    const text = input.value.trim();
    const mine = ++ticket;
    if (text.length < 2) { results = []; paint(); say(''); return; }
    say('Cercant…');
    try {
      const data = await api(`/api/games/${encodeURIComponent(id)}/karaoke/search?q=${encodeURIComponent(text)}`, { headers });
      if (mine !== ticket) return;
      results = data.results || []; lastReason = ''; say(results.length ? '' : 'Cap resultat per a aquesta cerca.'); paint();
    } catch (error) { if (mine === ticket) { results = []; paint(); say(error.message, true); } }
  };
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(search, 350); });
  list.addEventListener('click', async event => {
    const button = event.target.closest('button'); const row = button?.closest('.karaoke-result'); if (!row) return;
    const buttons = list.querySelectorAll('button'); buttons.forEach(item => { item.disabled = true; });
    say('Comprovant la lletra…'); adding = true;
    try {
      const view = await request(row.dataset.id);
      adding = false; results = []; paint(); input.value = ''; say('Afegida a la cua ✓');
      onChange?.(view);
    } catch (error) { adding = false; say(error.message, true); buttons.forEach(item => { item.disabled = Boolean(blocked()); }); }
  });
  return { refresh: paint };
}

const karaokeQueueHtml = (queue, { cancellable = () => true, empty = 'La cua és buida.' } = {}) => queue.length
  ? queue.map((item, index) => `<li class="karaoke-queue-item ${item.mine ? 'is-mine' : ''}"><b class="karaoke-queue-pos">${index + 1}</b><span class="karaoke-queue-text"><strong>${esc(item.title)}</strong><small>${esc(item.artist)} · ${esc(item.name)}</small></span>${cancellable(item) ? `<button class="button secondary" type="button" data-cancel="${esc(item.id)}">Cancel·la</button>` : ''}</li>`).join('')
  : `<li class="empty">${esc(empty)}</li>`;

// Consola d'administració de Karaoke (es mostra en lloc del control de partida).
export async function karaokeAdminView(id, first) {
  document.title = 'Karaoke · Bingo Musical';
  state.game = first;
  app.innerHTML = `<main class="admin-page karaoke-page"><div class="game-head admin-head"><div><div class="eyebrow">Karaoke · Sala <span class="room-code">${esc(id)}</span></div><h1>Karaoke en directe.</h1><p class="game-playlist">Els jugadors demanen cançons des del mòbil; tu també en pots afegir aquí.</p></div><div class="host-actions">${isAdminPc ? '<button class="button secondary" id="launch-tv" type="button">Llençar SmartTV</button>' : ''}<button class="button secondary" id="pair-tv" type="button">Vincular TV</button><button class="button danger" id="finish-game" type="button">Finalitzar la sessió</button></div></div>${deviceSelectorHtml()}<div class="admin-dashboard"><section class="panel admin-main"><div class="current-song"><div class="label">Ara sona</div><h2 id="karaoke-title">Cap cançó</h2><p class="current-song-meta"><span id="karaoke-artist">Prem «Reprodueix» per començar.</span></p><p class="karaoke-requested" id="karaoke-by"></p></div><div class="admin-controls radio-controls"><button class="button secondary" id="pause-song" type="button">⏸ Pausa</button><button class="button secondary" id="resume-song" type="button">▶ Reprèn</button><button class="button primary draw-button" id="karaoke-play" type="button">⏭ Reprodueix</button></div><div class="lyrics-sync"><span>Sincronització de la lletra</span><button class="button secondary" id="lyrics-earlier" type="button">− 0,5 s</button><b id="lyrics-offset">0,0 s</b><button class="button secondary" id="lyrics-later" type="button">+ 0,5 s</button></div><div id="karaoke-search-box"></div></section><aside class="panel admin-participants"><div class="eyebrow">Cua</div><h2>Peticions <small id="karaoke-count"></small></h2><ul class="karaoke-queue" id="karaoke-queue"></ul></aside></div></main>`;
  const post = (path, payload) => api(`/api/games/${id}/${path}`, { method: 'POST', headers: KARAOKE_JSON, body: JSON.stringify(payload || {}) });
  let data = first;
  const render = next => {
    window.deviceSelectorUpdate?.(next); data = next; state.game = next;
    const karaoke = next.karaoke; const last = karaoke.current;
    document.querySelector('#karaoke-title').textContent = last?.title || 'Cap cançó';
    document.querySelector('#karaoke-artist').textContent = last ? last.artist : 'Prem «Reprodueix» per començar.';
    document.querySelector('#karaoke-by').textContent = last?.requestedBy ? `Demanada per ${last.requestedBy}` : '';
    document.querySelector('#karaoke-count').textContent = `${karaoke.queue.length}/${karaoke.maxQueue}`;
    document.querySelector('#karaoke-queue').innerHTML = karaokeQueueHtml(karaoke.queue, { empty: 'Encara no hi ha cap petició.' });
    document.querySelector('#pause-song').disabled = !last || next.paused;
    document.querySelector('#resume-song').disabled = !last || !next.paused;
    if (!busy) document.querySelector('#karaoke-play').disabled = !karaoke.queue.length;
    document.querySelector('#lyrics-offset').textContent = formatSyncOffset(next.playback?.offsetMs);
    search.refresh();
  };
  let busy = false;
  const search = karaokeSearch(document.querySelector('#karaoke-search-box'), {
    id, request: async trackId => (await post('karaoke/request', { trackId })), onChange: render,
    blocked: () => data.karaoke.queue.length >= data.karaoke.maxQueue ? `La cua és plena (${data.karaoke.maxQueue}). Cancel·la o reprodueix una cançó.` : ''
  });
  const guarded = (promise, onError = alert) => promise.catch(error => onError(error.message));
  document.querySelector('#launch-tv')?.addEventListener('click', event => launchLinkedTv(id, event.currentTarget));
  document.querySelector('#pair-tv').addEventListener('click', () => pairTvDialog(id));
  document.querySelector('#pause-song').addEventListener('click', () => guarded(post('pause').then(render)));
  document.querySelector('#resume-song').addEventListener('click', () => guarded(post('resume').then(render)));
  document.querySelector('#karaoke-play').addEventListener('click', async event => {
    const button = event.currentTarget; busy = true; button.disabled = true; button.textContent = '⏭ Reproduint...';
    try { render(await post('karaoke/play')); } catch (error) { alert(error.message); }
    finally { busy = false; button.textContent = '⏭ Reprodueix'; button.disabled = !data.karaoke.queue.length; }
  });
  for (const [selector, deltaMs] of [['#lyrics-earlier', -500], ['#lyrics-later', 500]]) document.querySelector(selector).addEventListener('click', () => guarded(post('lyrics/offset', { deltaMs }).then(result => { document.querySelector('#lyrics-offset').textContent = formatSyncOffset(result.offsetMs); })));
  document.querySelector('#karaoke-queue').addEventListener('click', event => {
    const button = event.target.closest('[data-cancel]'); if (!button) return;
    button.disabled = true;
    guarded(post('karaoke/cancel', { requestId: button.dataset.cancel }).then(render), message => { button.disabled = false; alert(message); });
  });
  document.querySelector('#finish-game').addEventListener('click', async event => {
    if (!confirm('Vols finalitzar la sessió de Karaoke? Jugadors i pantalles en seran fora.')) return;
    const button = event.currentTarget; button.disabled = true;
    try { await post('close'); if (poll.timer) clearInterval(poll.timer); location.href = adminUrl(); } catch (error) { button.disabled = false; alert(error.message); }
  });
  render(first);
  mountDeviceSelector(id, first);
  poll.timer = setInterval(async () => { try { const next = await api(`/api/games/${id}`); if (next.status === 'finished') { clearInterval(poll.timer); alert('Sessió finalitzada'); location.href = adminUrl(); return; } if (!busy) render(next); } catch {} }, 1500);
}

// Pantalla del jugador: cerca, la seva petició i la cua.
export function karaokePlayerView(id) {
  const player = state.player; const token = sessionStorage.getItem(`bingo-token-${id}`);
  const playerHeaders = { 'X-Player-Id': player.id, 'X-Join-Token': token };
  document.title = 'Karaoke · Bingo Musical Player';
  app.innerHTML = `<main class="mobile-page karaoke-player">${brand()}<div class="eyebrow">Karaoke · Sala ${esc(id)}</div><h1 class="mobile-title">Hola,<br><span>${esc(player.name)}.</span></h1><section class="panel karaoke-now"><div class="label">Ara sona</div><strong id="karaoke-title">—</strong><small id="karaoke-artist"></small></section><div id="karaoke-search-box"></div><section class="panel"><div class="eyebrow">Cua <span id="karaoke-count"></span></div><ul class="karaoke-queue" id="karaoke-queue"></ul></section></main>`;
  const post = (path, payload) => api(`/api/games/${id}/${path}`, { method: 'POST', headers: KARAOKE_JSON, body: JSON.stringify({ playerId: player.id, joinToken: token, ...payload }) });
  let data = state.game;
  const render = next => {
    data = next; state.game = next;
    const karaoke = next.karaoke;
    document.querySelector('#karaoke-title').textContent = karaoke.current?.title || 'Cap cançó';
    document.querySelector('#karaoke-artist').textContent = karaoke.current ? `${karaoke.current.artist}${karaoke.current.requestedBy ? ` · ${karaoke.current.requestedBy}` : ''}` : '';
    document.querySelector('#karaoke-count').textContent = `${karaoke.queue.length}/${karaoke.maxQueue}`;
    document.querySelector('#karaoke-queue').innerHTML = karaokeQueueHtml(karaoke.queue, { cancellable: item => item.mine, empty: 'Encara no hi ha cap petició. Sigues el primer!' });
    search.refresh();
  };
  const search = karaokeSearch(document.querySelector('#karaoke-search-box'), {
    id, headers: playerHeaders, request: trackId => post('karaoke/request', { trackId }), onChange: render,
    blocked: () => data.karaoke.queue.some(item => item.mine) ? 'Ja tens una cançó a la cua. Cancel·la-la o espera que soni.' : data.karaoke.queue.length >= data.karaoke.maxQueue ? `La cua és plena (${data.karaoke.maxQueue}). Torna-ho a provar d’aquí una estona.` : ''
  });
  document.querySelector('#karaoke-queue').addEventListener('click', async event => {
    const button = event.target.closest('[data-cancel]'); if (!button) return;
    button.disabled = true;
    try { render(await post('karaoke/cancel', { requestId: button.dataset.cancel })); } catch (error) { button.disabled = false; alert(error.message); }
  });
  render(data);
  if (poll.timer) clearInterval(poll.timer);
  poll.timer = setInterval(async () => {
    try {
      const next = await api(`/api/games/${id}?view=player&playerId=${encodeURIComponent(player.id)}`);
      if (next.status === 'finished') return renderFinished();
      render(next);
      api(`/api/games/${id}/heartbeat`, { method: 'POST', headers: KARAOKE_JSON, body: JSON.stringify({ playerId: player.id, joinToken: token }) }).catch(() => {});
    } catch {}
  }, 1500);
}
