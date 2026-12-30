const app = document.querySelector('#app');
const params = new URLSearchParams(location.search);
const room = params.get('room');
const pathname = location.pathname.replace(/\/+$/, '') || '/';
const hostname = location.hostname.toLowerCase();
const isPlayerEntry = hostname.startsWith('player.') || pathname === '/player' || pathname.startsWith('/player/');
const isSmartTvEntry = pathname === '/smarttv' || pathname.startsWith('/smarttv/');
const isAdminEntry = !isPlayerEntry && !isSmartTvEntry;
const isAdminMobile = isAdminEntry && (pathname === '/admin/mobile' || pathname.startsWith('/admin/mobile/'));
const isAdminPc = isAdminEntry && !isAdminMobile;
const adminBase = isAdminMobile ? '/admin/mobile' : '/';
const adminUrl = (query = '') => `${adminBase}${query}`;
const homeUrl = isPlayerEntry ? '/player' : adminUrl();
// Llença una pestanya SmartTV i la vincula a la partida: la pestanya envia el seu codi per postMessage i aquí es vincula.
function launchLinkedTv(id, button) {
  const tab = window.open('/smarttv?autopair=1', '_blank');
  if (!tab) { setButtonFeedback(button, 'error', 'Pestanya bloquejada'); setTimeout(() => setButtonFeedback(button, 'idle'), 3000); return; }
  setButtonFeedback(button, 'pending', 'Vinculant…');
  const stop = () => { window.removeEventListener('message', listener); clearTimeout(timer); };
  const finish = (state, text) => { stop(); setButtonFeedback(button, state, text); setTimeout(() => setButtonFeedback(button, 'idle'), 3000); };
  const listener = async event => {
    if (event.origin !== location.origin || event.source !== tab || event.data?.type !== 'tv-pair-code') return;
    stop();
    try { await api(`/api/games/${encodeURIComponent(id)}/tv/pair`, json({ code: String(event.data.code || '').toUpperCase() })); finish('success', 'SmartTV vinculada'); }
    catch { finish('error', 'No s’ha vinculat: usa «Vincular TV»'); }
  };
  const timer = setTimeout(() => finish('idle'), 60000);
  window.addEventListener('message', listener);
}
const scriptLoads = new Map();
const loadScript = src => { if (!scriptLoads.has(src)) scriptLoads.set(src, new Promise((resolve, reject) => { const script = document.createElement('script'); script.src = src; script.onload = resolve; script.onerror = () => { scriptLoads.delete(src); reject(new Error('No s’ha pogut carregar el component necessari')); }; document.head.appendChild(script); })); return scriptLoads.get(src); };
let pollTimer;
let state = { game: null, player: null, card: null };

const showLoading = (text = 'Carregant...') => { let overlay = document.querySelector('#loading-overlay'); if (!overlay) { overlay = document.createElement('div'); overlay.id = 'loading-overlay'; overlay.className = 'loading-overlay'; overlay.setAttribute('role', 'status'); overlay.setAttribute('aria-live', 'polite'); overlay.innerHTML = '<div class="loading-box"><i class="loading-spinner" aria-hidden="true"></i><span class="loading-text"></span></div>'; document.body.appendChild(overlay); } overlay.querySelector('.loading-text').textContent = text; };
const hideLoading = () => document.querySelector('#loading-overlay')?.remove();
const esc = value => String(value).replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#039;','"':'&quot;'}[c]));
const hitsterPersonText = person => typeof person === 'string' ? person : person?.name || person?.actor || person?.character || person?.personaje || '';
const hitsterCastText = person => {
  if (typeof person === 'string') return person;
  const name = person?.name || person?.actor || '';
  const character = person?.character || person?.personaje || '';
  return character && name ? `${character} - ${name}` : name || character;
};
const hitsterSolutionHtml = solution => {
  if (!solution) return '';
  if (solution.trackTitle || solution.artistName) return `<span class="hitster-solution-title">${esc(solution.trackTitle || '')} - ${esc(solution.releaseYear || '')}</span><span class="hitster-solution-director">${esc(solution.artistName || '')}</span>`;
  const directors = (Array.isArray(solution.directors) ? solution.directors : []).map(hitsterPersonText).filter(Boolean).join(', ');
  const cast = (Array.isArray(solution.cast) ? solution.cast : []).map(hitsterCastText).filter(Boolean);
  return `<span class="hitster-solution-title">${esc(solution.title || '')} - ${esc(solution.releaseYear || '')}</span>${directors ? `<span class="hitster-solution-director">Director: ${esc(directors)}</span>` : ''}${cast.length ? `<ul class="hitster-solution-cast">${cast.map(person => `<li>${esc(person)}</li>`).join('')}</ul>` : ''}`;
};
const json = body => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const api = async (url, options = {}) => { const headers = new Headers(options.headers || {}); const token = isAdminEntry ? adminAuthToken() : null; if (token && !headers.has('Authorization')) headers.set('Authorization', `Bearer ${token}`); const response = await fetch(url, { ...options, headers }); const raw = await response.text(); let data = {}; try { data = raw ? JSON.parse(raw) : {}; } catch { if (!response.ok) throw new Error(raw || `Error HTTP ${response.status}`); throw new Error('Resposta invàlida del servidor'); } if (!response.ok) throw new Error(data.error || raw || 'Hi ha hagut un error'); return data; };
const gameStateLabel = status => ({ preparing: 'Preparant', lobby: 'Esperant jugadors', playing: 'En joc', paused: 'Partida pausada', revealing: 'Revelant cançó', reconnecting: 'Reconectant', finished: 'Partida finalitzada' }[status] || 'Bingo Musical');
const setButtonFeedback = (button, state, text) => { if (!button) return; button.dataset.feedbackState = state; if (text) button.dataset.idleText ||= button.textContent; button.textContent = text || button.dataset.idleText || button.textContent; button.classList.toggle('feedback-loading', state === 'pending'); button.classList.toggle('feedback-success', state === 'success'); button.classList.toggle('feedback-error', state === 'error'); button.disabled = state === 'pending'; };
const liveMessage = (selector, message, kind = '') => { const el = document.querySelector(selector); if (!el) return; el.textContent = message || ''; el.className = `form-hint live-message${kind ? ` is-${kind}` : ''}`; };

function setupPwa() {
  if (isSmartTvEntry) { document.title = 'Bingo Musical TV'; document.body.dataset.entry = 'smarttv'; return; }
  const player = isPlayerEntry;
  document.title = player ? 'Bingo Musical Player' : isAdminMobile ? 'Bingo Musical Admin Mòbil' : 'Bingo Musical Admin';
  document.body.dataset.entry = player ? 'player' : 'admin';
  document.body.dataset.adminMode = isAdminMobile ? 'mobile' : isAdminPc ? 'pc' : '';
  document.querySelector('#site-topbar .brand')?.setAttribute('href', homeUrl);
  const installable = player || isAdminMobile;
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations().then(registrations => registrations.filter(item => new URL(item.scope).pathname === '/' || (!installable && new URL(item.scope).pathname.startsWith('/admin'))).forEach(item => item.unregister())).catch(() => {});
    if (installable) navigator.serviceWorker.register(player ? '/player-sw.js' : '/admin-sw.js', { scope: player ? '/player' : '/admin/mobile' }).catch(() => {});
  }
  if (installable) {
    let touchIcon = document.querySelector('link[rel="apple-touch-icon"]');
    if (!touchIcon) { touchIcon = document.createElement('link'); touchIcon.rel = 'apple-touch-icon'; document.head.appendChild(touchIcon); }
    touchIcon.href = player ? '/icons/player-180.png' : '/icons/admin-180.png';
    let manifest = document.querySelector('link[rel="manifest"]');
    if (!manifest) { manifest = document.createElement('link'); manifest.rel = 'manifest'; document.head.appendChild(manifest); }
    manifest.href = player ? '/player.webmanifest' : '/admin.webmanifest';
  } else document.querySelector('link[rel="manifest"]')?.remove();
}
// Accessos de la pantalla d'inici del PC: QR + URL de l'admin mòbil i dels jugadors, i només la URL de la Smart TV.
// Buit si no s'aplica (entrada mòbil) o no es pot generar.
async function homeLinksHtml() {
  if (!isAdminPc) return '';
  try {
    const isLocalhost = ['localhost', '127.0.0.1', '::1'].includes(location.hostname);
    const origin = isLocalhost ? (await api('/api/network')).origin : location.origin;
    await loadScript('/vendor/qrcode.js');
    const link = ({ label, path, qr: withQr }) => {
      const url = `${origin}${path}`;
      let code = '';
      if (withQr) { const qr = qrcode(0, 'M'); qr.addData(url); qr.make(); code = `<div class="home-link-qr">${qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true, alt: `QR per obrir ${label}` })}</div>`; }
      return `<div class="home-link"><span class="home-link-label">${esc(label)}</span>${code}<a href="${esc(url)}" class="home-link-url">${esc(url)}</a></div>`;
    };
    return `<div class="home-links">${[{ label: 'Admin mòbil', path: '/admin/mobile', qr: true }, { label: 'Jugadors', path: '/player', qr: true }, { label: 'Smart TV', path: '/smarttv', qr: false }].map(link).join('')}</div>`;
  } catch { return ''; }
}

async function connectSpotify(returnTo = '/') { const result = await api('/api/spotify/login', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ returnTo }) }); location.href = result.url; }

function brand() { return `<a class="brand" href="${homeUrl}"><span class="brand-mark">♫</span><span>Bingo <em>Musical</em></span></a>`; }

async function settingsView() {
  document.title = 'Settings · Hitster';
  if (!isAdminPc) { location.href = homeUrl; return; }
  const view = { items: [], search: '', mediaType: '', active: 'true', editingId: null };
  const normalized = item => ({ media_type: item.mediaType, spotify_id: item.spotifyId, spotify_type: item.spotifyType, track_title: item.trackTitle, album_title: item.albumTitle, popularity: item.popularity, title: item.title, localized_title: item.localizedTitle, release_year: item.releaseYear, directors: item.directors || [], cast: item.cast || [], tmdb_id: item.tmdbId, tmdb_type: item.tmdbType, wikidata_id: item.wikidataId });
  const showLogin = () => { app.innerHTML = `<main class="settings-page"><section class="panel settings-login"><div class="eyebrow">Settings</div><h1>Catálogo Hitster</h1><p class="sub">Necesitas iniciar sesión como organizador para consultar y mantener este catálogo.</p><a class="button primary" href="/?login=1">Iniciar sesión</a></section></main>`; };
  const render = () => {
    const rows = view.items.length ? view.items.map(item => `<tr><td><span class="catalog-badge ${item.mediaType}">${esc(item.mediaType === 'movie' ? 'Película' : 'Serie')}</span></td><td><strong>${esc(item.trackTitle)}</strong><small>${esc(item.spotifyId)}</small></td><td>${esc(item.title)}${item.localizedTitle ? `<small>${esc(item.localizedTitle)}</small>` : ''}</td><td>${esc(item.releaseYear || '—')}</td><td><span class="catalog-status ${item.isActive ? 'active' : 'inactive'}">${item.isActive ? 'Activa' : 'Inactiva'}</span></td><td><div class="catalog-actions"><button class="button secondary small-button" type="button" data-edit="${esc(item.id)}">Editar</button><button class="button secondary small-button" type="button" data-toggle="${esc(item.id)}">${item.isActive ? 'Desactivar' : 'Reactivar'}</button></div></td></tr>`).join('') : '<tr><td colspan="6"><span class="empty">No hay entradas que coincidan.</span></td></tr>';
    const editing = view.editingId ? view.items.find(item => item.id === view.editingId) : null;
    app.innerHTML = `<main class="settings-page"><div class="settings-head"><div><div class="eyebrow">Settings · Hitster</div><h1>Catálogo de películas y series</h1><p class="sub">Consulta y añade las canciones que podrán aparecer en el juego.</p></div><a class="button secondary" href="${homeUrl}">Volver</a></div><div class="settings-grid"><section class="panel settings-editor"><div class="settings-section-heading"><div><div class="eyebrow">${editing ? 'Editar entrada' : 'Importar entradas'}</div><h2>${editing ? 'Actualiza el JSON' : 'Pega un JSON válido'}</h2></div>${editing ? '<button class="button secondary small-button" id="cancel-edit" type="button">Cancelar edición</button>' : ''}</div><p class="form-hint">Acepta un objeto o un array con el formato de los JSON de películas/series o el formato normalizado.</p><textarea id="hitster-json" class="settings-json" spellcheck="false" placeholder='[{"media_type":"movie","spotify_id":"...","track_title":"...","title":"..."}]'>${editing ? esc(JSON.stringify(normalized(editing), null, 2)) : ''}</textarea><div class="settings-editor-actions"><button class="button primary" id="save-json" type="button">${editing ? 'Guardar cambios' : 'Importar JSON'}</button><span id="settings-message" class="settings-message" role="alert"></span></div></section><section class="panel settings-list-panel"><div class="settings-list-tools"><input id="catalog-search" type="search" placeholder="Buscar canción o título..." value="${esc(view.search)}" /><select id="catalog-type"><option value="">Películas y series</option><option value="movie" ${view.mediaType === 'movie' ? 'selected' : ''}>Películas</option><option value="series" ${view.mediaType === 'series' ? 'selected' : ''}>Series</option></select><select id="catalog-active"><option value="true" ${view.active === 'true' ? 'selected' : ''}>Activas</option><option value="false" ${view.active === 'false' ? 'selected' : ''}>Inactivas</option><option value="all" ${view.active === 'all' ? 'selected' : ''}>Todas</option></select></div><div class="settings-table-wrap"><table class="settings-table"><thead><tr><th>Tipo</th><th>Canción</th><th>Título</th><th>Año</th><th>Estado</th><th></th></tr></thead><tbody>${rows}</tbody></table></div></section></div></main>`;
    const musicLink = document.createElement('a'); musicLink.className = 'button secondary'; musicLink.href = '/settings/music'; musicLink.textContent = 'Catàleg musical'; document.querySelector('.settings-head')?.appendChild(musicLink);
    document.querySelector('#catalog-search').addEventListener('input', event => { view.search = event.target.value; load(); });
    document.querySelector('#catalog-type').addEventListener('change', event => { view.mediaType = event.target.value; load(); });
    document.querySelector('#catalog-active').addEventListener('change', event => { view.active = event.target.value; load(); });
    document.querySelector('#save-json').addEventListener('click', save);
    document.querySelector('#cancel-edit')?.addEventListener('click', () => { view.editingId = null; render(); });
    document.querySelectorAll('[data-edit]').forEach(button => button.addEventListener('click', () => { view.editingId = button.dataset.edit; render(); document.querySelector('#hitster-json')?.focus(); }));
    document.querySelectorAll('[data-toggle]').forEach(button => button.addEventListener('click', () => toggle(button.dataset.toggle)));
  };
  const load = async () => { try { const query = new URLSearchParams({ active: view.active }); if (view.search.trim()) query.set('search', view.search.trim()); if (view.mediaType) query.set('mediaType', view.mediaType); view.items = await api(`/api/hitster/soundtracks?${query}`); render(); } catch (error) { if (/organizador|sessió|401/i.test(error.message)) return showLogin(); app.innerHTML = `<main class="settings-page"><section class="panel"><h1>No se ha podido cargar el catálogo</h1><p class="sub">${esc(error.message)}</p><button class="button secondary" id="retry-settings" type="button">Reintentar</button></section></main>`; document.querySelector('#retry-settings')?.addEventListener('click', load); } };
  const save = async () => { const message = document.querySelector('#settings-message'); const textarea = document.querySelector('#hitster-json'); let value; try { value = JSON.parse(textarea.value); } catch { message.textContent = 'El texto no es un JSON válido.'; message.className = 'settings-message is-error'; return; } if (!value || (Array.isArray(value) && !value.length) || (typeof value !== 'object')) { message.textContent = 'El JSON ha de ser un objeto o un array no vacío.'; message.className = 'settings-message is-error'; return; } const button = document.querySelector('#save-json'); button.disabled = true; message.textContent = 'Guardando...'; message.className = 'settings-message'; const editingId = view.editingId; try { const result = editingId ? await api(`/api/hitster/soundtracks/${encodeURIComponent(editingId)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value) }) : await api('/api/hitster/soundtracks/import', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value) }); view.editingId = null; message.textContent = editingId ? 'Entrada actualizada.' : `Importadas ${result.imported || 1} entradas.`; message.className = 'settings-message is-success'; await load(); } catch (error) { button.disabled = false; message.textContent = error.message; message.className = 'settings-message is-error'; } };
  const toggle = async id => { const item = view.items.find(row => row.id === id); if (!item) return; try { await api(`/api/hitster/soundtracks/${encodeURIComponent(id)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ isActive: !item.isActive }) }); await load(); } catch (error) { alert(error.message); } };
  await load();
}


async function settingsMusicView() {
  document.title = 'Settings · Hitster musical';
  if (!isAdminPc) { location.href = homeUrl; return; }
  const view = { blocks: [], tracks: [], active: 'true', blockId: '', search: '' };
  const showLogin = () => { app.innerHTML = `<main class="settings-page"><section class="panel settings-login"><div class="eyebrow">Settings</div><h1>Catálogo Hitster musical</h1><p class="sub">Necesitas iniciar sesión como organizador para mantener los bloques musicales.</p><a class="button primary" href="/?login=1">Iniciar sesión</a></section></main>`; };
  const render = () => {
    const rows = view.tracks.length ? view.tracks.map(item => `<tr><td><strong>${esc(item.trackTitle)}</strong><small>${esc(item.spotifyId)}</small></td><td>${esc(item.artistName)}<small>${esc(item.artistType)}</small></td><td>${esc(item.releaseYear)}</td><td><span class="catalog-status ${item.isActive ? 'active' : 'inactive'}">${item.isActive ? 'Activa' : 'Inactiva'}</span></td><td><button class="button secondary small-button" type="button" data-music-toggle="${esc(item.id)}">${item.isActive ? 'Desactivar' : 'Reactivar'}</button></td></tr>`).join('') : '<tr><td colspan="5"><span class="empty">No hay canciones que coincidan.</span></td></tr>';
    const blocks = view.blocks.map(item => `<option value="${esc(item.id)}" ${view.blockId === item.id ? 'selected' : ''}>${esc(item.name)} · ${item.trackCount} cançons</option>`).join('');
    app.innerHTML = `<main class="settings-page"><div class="settings-head"><div><div class="eyebrow">Settings · Hitster musical</div><h1>Blocs musicals</h1><p class="sub">Importa els JSON amb <code>Hitster_bloque</code> i <code>canciones</code>.</p></div><div class="host-actions"><a class="button secondary" href="/settings">Catàleg BSO</a><a class="button secondary" href="${homeUrl}">Tornar</a></div></div><div class="settings-grid"><section class="panel settings-editor"><div class="settings-section-heading"><div><div class="eyebrow">Importar bloc</div><h2>Enganxa el JSON</h2></div></div><p class="form-hint">El document ha de contenir el nom del bloc i l’array de cançons.</p><textarea id="music-json" class="settings-json" spellcheck="false" placeholder='{"Hitster_bloque":"Temazos","canciones":[{"spotify_id":"...","cancion":"...","nombre":"...","tipo":"grupo","anio_publicacion":2001}]}'></textarea><div class="settings-editor-actions"><button class="button primary" id="music-save" type="button">Importar bloc</button><span id="music-message" class="settings-message" role="alert"></span></div></section><section class="panel settings-list-panel"><div class="settings-list-tools"><input id="music-search" type="search" placeholder="Buscar cançó o artista..." value="${esc(view.search)}" /><select id="music-block"><option value="">Tots els blocs</option>${blocks}</select><select id="music-active"><option value="true" ${view.active === 'true' ? 'selected' : ''}>Actives</option><option value="false" ${view.active === 'false' ? 'selected' : ''}>Inactives</option><option value="all" ${view.active === 'all' ? 'selected' : ''}>Totes</option></select></div><div class="settings-table-wrap"><table class="settings-table"><thead><tr><th>Cançó</th><th>Intèrpret</th><th>Any</th><th>Estat</th><th></th></tr></thead><tbody>${rows}</tbody></table></div></section></div></main>`;
    document.querySelector('#music-search').addEventListener('input', event => { view.search = event.target.value; loadTracks(); });
    document.querySelector('#music-block').addEventListener('change', event => { view.blockId = event.target.value; loadTracks(); });
    document.querySelector('#music-active').addEventListener('change', event => { view.active = event.target.value; loadTracks(); });
    document.querySelector('#music-save').addEventListener('click', save);
    document.querySelectorAll('[data-music-toggle]').forEach(button => button.addEventListener('click', () => toggleTrack(button.dataset.musicToggle)));
  };
  const loadBlocks = async () => { view.blocks = await api(`/api/hitster/music/blocks?active=${encodeURIComponent(view.active)}`); };
  const loadTracks = async () => { const query = new URLSearchParams({ active: view.active }); if (view.blockId) query.set('blockId', view.blockId); if (view.search.trim()) query.set('search', view.search.trim()); view.tracks = await api(`/api/hitster/music/tracks?${query}`); render(); };
  const load = async () => { try { await loadBlocks(); await loadTracks(); } catch (error) { if (/organizador|sessió|401/i.test(error.message)) return showLogin(); app.innerHTML = `<main class="settings-page"><section class="panel"><h1>No se ha podido cargar el catálogo musical</h1><p class="sub">${esc(error.message)}</p><button class="button secondary" id="retry-music" type="button">Reintentar</button></section></main>`; document.querySelector('#retry-music')?.addEventListener('click', load); } };
  const save = async () => { const message = document.querySelector('#music-message'); const textarea = document.querySelector('#music-json'); let value; try { value = JSON.parse(textarea.value); } catch { message.textContent = 'El text no és un JSON vàlid.'; message.className = 'settings-message is-error'; return; } const button = document.querySelector('#music-save'); button.disabled = true; message.textContent = 'Important...'; try { const result = await api('/api/hitster/music/import', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value) }); message.textContent = `Importades ${result.imported} cançons.`; message.className = 'settings-message is-success'; textarea.value = ''; await load(); } catch (error) { message.textContent = error.message; message.className = 'settings-message is-error'; } finally { button.disabled = false; } };
  const toggleTrack = async id => { const item = view.tracks.find(row => row.id === id); if (!item) return; try { await api(`/api/hitster/music/tracks/${encodeURIComponent(id)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ isActive: !item.isActive }) }); await load(); } catch (error) { alert(error.message); } };
  await load();
}

async function wizardView(existingId = '') {
  document.title = 'Nova partida · Bingo Musical';
  const json = body => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const steps = ['Joc i configuració', 'Font de cançons', 'Inici del joc'];
  const wizard = { step: existingId ? 3 : 1, gameType: 'bingo', config: { rows: '', columns: '', numbersPerRow: '', lyrics: 'after-reveal', lyricsOn: true, blockId: '' }, playlist: null, block: null, gameId: existingId, game: null };
  let catalog = null; let playlists = []; let playlistLoadError = ''; let starting = false; let creating = false;
  const gameDef = () => catalog?.games.find(item => item.id === wizard.gameType);
  const isDiscovery = () => gameDef()?.usesPlayers === false;
  const isHitster = () => ['hitster-bso', 'hitster-music', 'hitster-custom'].includes(wizard.gameType);
  const isHitsterMusic = () => wizard.gameType === 'hitster-music';
  const isHitsterCustom = () => wizard.gameType === 'hitster-custom';
  showLoading('Preparant la partida...');
  try {
    if (existingId) {
      wizard.game = await api(`/api/games/${existingId}`);
      if (wizard.game.status === 'playing') { location.href = adminUrl(`?admin=${encodeURIComponent(existingId)}`); return; }
      wizard.gameId = wizard.game.id;
    } else {
      if (!await ensureAdminReady()) { location.href = homeUrl; return; }
      catalog = await api('/api/games/catalog');
      const defaults = catalog.games.find(item => item.id === 'bingo').defaults; wizard.playlistDisplay = { ...catalog.games.find(item => item.id === 'discovery').playlistDisplay };
      const hitsterDefaults = catalog.games.find(item => item.id === 'hitster-bso')?.defaults || { difficulty: 'basic', songSeconds: 25 };
      wizard.config = { rows: String(defaults.rows), columns: String(defaults.columns), numbersPerRow: String(defaults.numbersPerRow), difficulty: hitsterDefaults.difficulty, songSeconds: String(hitsterDefaults.songSeconds), lyrics: !defaults.lyrics || defaults.lyrics === 'off' ? 'after-reveal' : defaults.lyrics, lyricsOn: defaults.lyrics !== 'off' };
    }
  } finally { hideLoading(); }

  const limits = catalog?.limits.bingo; const gameDefinition = () => catalog?.games.find(item => item.id === wizard.gameType);
  const songLimits = () => gameDefinition()?.playlistLimits || null;
  let playlistsFor = null;
  const ensurePlaylists = async () => {
    if (isHitster() && !isHitsterCustom()) return;
    if (playlistsFor === wizard.gameType) return;
    showLoading('Carregant les playlists...');
    try { playlistLoadError = ''; playlists = await api(`/api/spotify/playlists?gameType=${encodeURIComponent(wizard.gameType)}&limits=off`); } catch (error) { playlists = []; playlistLoadError = error.message; } finally { hideLoading(); }
    playlistsFor = wizard.gameType;
  };
  const parse = value => /^\s*\d+\s*$/.test(String(value)) ? Number.parseInt(value, 10) : NaN;
  const numericConfig = () => ({ rows: parse(wizard.config.rows), columns: parse(wizard.config.columns), numbersPerRow: parse(wizard.config.numbersPerRow) });
  const configErrors = () => {
    if (isDiscovery()) return {};
    if (isHitster()) { const seconds = parse(wizard.config.songSeconds); return !['basic', 'expert'].includes(wizard.config.difficulty) || !Number.isInteger(seconds) || seconds < 1 || seconds > 600 ? { songSeconds: 'Introdueix una dificultat vàlida i una durada entre 1 i 600 segons' } : {}; }
    const { rows, columns, numbersPerRow } = numericConfig(); const errors = {};
    if (!Number.isInteger(rows) || rows < limits.rows.min || rows > limits.rows.max) errors.rows = `Introdueix un enter entre ${limits.rows.min} i ${limits.rows.max}`;
    if (!Number.isInteger(columns) || columns < limits.columns.min || columns > limits.columns.max) errors.columns = `Introdueix un enter entre ${limits.columns.min} i ${limits.columns.max}`;
    if (!Number.isInteger(numbersPerRow) || numbersPerRow < 1) errors.numbersPerRow = 'Introdueix un enter d’1 o més';
    if (!errors.columns && !errors.numbersPerRow && numbersPerRow > columns) errors.numbersPerRow = `No pot superar les columnes (${columns})`;
    if (!errors.rows && !errors.columns && !errors.numbersPerRow && rows * numbersPerRow < columns) errors.numbersPerRow = `El cartró (${rows * numbersPerRow} cançons) no cobreix les ${columns} columnes`;
    return errors;
  };
  const playlistIssue = item => {
    const { rows, columns, numbersPerRow } = numericConfig(); const count = Number(item.songCount) || 0;
    const range = songLimits();
    if (range && count < range.min) return `Ha de tenir almenys ${range.min} cançons`;
    if (isDiscovery()) return '';
    if (count < columns) return `Necessita almenys ${columns} cançons (una per columna)`;
    if (count < rows * numbersPerRow) return `Necessita almenys ${rows * numbersPerRow} cançons per al cartró`;
    return '';
  };
  const stepper = () => `<ol class="wizard-steps">${steps.map((label, index) => `<li class="${index + 1 === wizard.step ? 'is-current' : ''} ${index + 1 < wizard.step ? 'is-done' : ''}"><b>${index + 1}</b><span>${esc(label)}</span></li>`).join('')}</ol>`;
  const frame = (title, content) => { app.innerHTML = `<main class="setup-page wizard-page"><div class="setup-head"><h1>${esc(title)}</h1>${wizard.step === 3 ? `<div class="host-actions">${isAdminPc ? '<button class="button secondary" id="launch-tv" type="button">Llençar SmartTV</button>' : ''}<button class="button secondary" id="pair-tv" type="button">Vincular TV</button></div>` : ''}</div>${stepper()}${content}</main>`; };

  const previewHtml = () => {
    const { rows, columns, numbersPerRow } = numericConfig();
    if (!Number.isInteger(rows) || !Number.isInteger(columns) || !Number.isInteger(numbersPerRow) || rows < 1 || columns < 1 || rows > 12 || columns > 30) return '';
    const cells = [];
    for (let row = 0; row < rows; row++) {
      const filled = new Set(Array.from({ length: Math.min(numbersPerRow, columns) }, (_, index) => (Math.floor(index * columns / Math.max(numbersPerRow, 1)) + row) % columns));
      for (let column = 0; column < columns; column++) cells.push(`<i class="${filled.has(column) ? 'is-filled' : ''}"></i>`);
    }
    return `<div class="wizard-preview" style="--preview-columns:${columns}" aria-hidden="true">${cells.join('')}</div>`;
  };

  const lyricsModes = [['after-reveal', 'Després de revelar la cançó'], ['always', 'Sempre, des que sona'], ['off', 'Sense lletra']];
  const renderStep1 = () => {
      frame('Nova partida', `<section class="panel wizard-panel"><div class="eyebrow">Pas 1</div><h2>Quin joc vols jugar?</h2><div class="wizard-games">${catalog.games.map(item => `<button type="button" class="wizard-game ${item.id === wizard.gameType ? 'selected' : ''}" data-game="${esc(item.id)}" ${item.available ? '' : 'disabled aria-disabled="true"'}><strong>${esc(item.name)}</strong><small>${esc(item.description)}</small>${item.available ? '' : '<span class="wizard-badge">Aviat</span>'}</button>`).join('')}</div><div id="bingo-config" ${isDiscovery() || isHitster() ? 'hidden' : ''}><h2 class="wizard-subtitle">Configuració del Bingo</h2><div class="wizard-fields">${[['rows', 'Files'], ['columns', 'Columnes'], ['numbersPerRow', 'Caselles amb cançó per fila']].map(([key, label]) => `<label class="wizard-field"><span>${label}</span><input type="number" inputmode="numeric" min="1" step="1" id="cfg-${key}" data-config="${key}" value="${esc(wizard.config[key])}" /><small class="wizard-error" id="err-${key}" role="alert"></small></label>`).join('')}</div></div><div id="hitster-config" ${isHitster() ? '' : 'hidden'}><h2 class="wizard-subtitle">Configuració de ${isHitsterMusic() ? 'Hitster musical' : 'Hitster BSO'}</h2><div class="wizard-fields"><label class="wizard-field"><span>Dificultat</span><select id="cfg-difficulty"><option value="basic" ${wizard.config.difficulty === 'basic' ? 'selected' : ''}>Basic</option><option value="expert" ${wizard.config.difficulty === 'expert' ? 'selected' : ''}>Expert</option></select></label><label class="wizard-field"><span>Segons de cançó</span><input type="number" inputmode="numeric" min="1" max="600" step="1" id="cfg-songSeconds" value="${esc(wizard.config.songSeconds)}" /><small class="wizard-error" id="err-songSeconds" role="alert"></small></label></div></div><div id="lyrics-config" ${isDiscovery() || isHitster() ? 'hidden' : ''}><h2 class="wizard-subtitle">Lletra a la pantalla</h2><div class="wizard-fields wizard-fields-single"><label class="wizard-check"><input type="checkbox" id="cfg-lyrics-on" ${wizard.config.lyricsOn ? 'checked' : ''} /><span>Mostrar lletra</span></label><label class="wizard-field" id="lyrics-timing" ${wizard.config.lyricsOn ? '' : 'hidden'}><span>Quan es mostra la lletra de la cançó?</span><select id="cfg-lyrics" data-lyrics>${lyricsModes.filter(([value]) => value !== 'off').map(([value, label]) => `<option value="${value}" ${value === wizard.config.lyrics ? 'selected' : ''}>${label}</option>`).join('')}</select><small class="wizard-hint">Les lletres es descarreguen d’LRCLIB abans de començar.</small></label></div></div><div id="bingo-preview" ${isDiscovery() || isHitster() ? 'hidden' : ''}><p class="form-hint" id="wizard-summary"></p><div id="wizard-preview-slot"></div></div><div class="wizard-actions"><a class="button secondary" href="${homeUrl}">Cancel·la</a><button class="button primary" id="wizard-next" type="button">Següent</button></div></section>`);
    const refresh = () => {
      const errors = configErrors();
      for (const key of ['rows', 'columns', 'numbersPerRow']) { const input = document.querySelector(`#cfg-${key}`); input.classList.toggle('is-invalid', Boolean(errors[key])); document.querySelector(`#err-${key}`).textContent = errors[key] || ''; }
      if (isHitster()) { document.querySelector('#cfg-songSeconds').classList.toggle('is-invalid', Boolean(errors.songSeconds)); document.querySelector('#err-songSeconds').textContent = errors.songSeconds || ''; }
      const { rows, numbersPerRow } = numericConfig();
      if (isDiscovery() || isHitster()) { document.querySelector('#wizard-next').disabled = Object.keys(errors).length > 0; return; }
      document.querySelector('#wizard-summary').textContent = Object.keys(errors).length ? '' : `${rows * numbersPerRow} cançons per cartró (${numbersPerRow} per fila).`;
      document.querySelector('#wizard-preview-slot').innerHTML = Object.keys(errors).length ? '' : previewHtml();
      document.querySelector('#wizard-next').disabled = Object.keys(errors).length > 0;
    };
    document.querySelectorAll('.wizard-game:not([disabled])').forEach(button => button.addEventListener('click', () => { wizard.gameType = button.dataset.game; document.querySelectorAll('.wizard-game').forEach(item => item.classList.toggle('selected', item === button)); const hidden = isDiscovery(); document.querySelector('#bingo-config').hidden = hidden || isHitster(); document.querySelector('#bingo-preview').hidden = hidden || isHitster(); document.querySelector('#hitster-config').hidden = !isHitster(); document.querySelector('#lyrics-config').hidden = hidden || isHitster(); refresh(); }));
    document.querySelectorAll('[data-config]').forEach(input => input.addEventListener('input', () => { wizard.config[input.dataset.config] = input.value; refresh(); }));
    document.querySelector('#cfg-difficulty').addEventListener('change', event => { wizard.config.difficulty = event.target.value; refresh(); });
    document.querySelector('#cfg-lyrics').addEventListener('change', event => { wizard.config.lyrics = event.target.value; });
    document.querySelector('#cfg-lyrics-on').addEventListener('change', event => { wizard.config.lyricsOn = event.target.checked; document.querySelector('#lyrics-timing').hidden = !event.target.checked; });
    document.querySelector('#cfg-songSeconds').addEventListener('input', event => { wizard.config.songSeconds = event.target.value; refresh(); });
    document.querySelector('#wizard-next').addEventListener('click', async () => { if (Object.keys(configErrors()).length) return; await ensurePlaylists(); wizard.step = 2; renderStep2(); });
    refresh();
  };

  const renderStep2 = () => {
    if (isHitster() && !isHitsterCustom()) {
      if (isHitsterMusic()) {
        frame('Nova partida', `<section class="panel wizard-panel"><div class="eyebrow">Pas 2</div><h2>Quin bloc musical?</h2><p class="form-hint" id="hitster-catalog-note">Comprovant els blocs actius...</p><div class="setup-playlist-list" id="hitster-blocks"></div><p class="form-hint wizard-error" id="wizard-status" role="alert"></p><div class="wizard-actions"><button class="button secondary" id="wizard-back" type="button">Enrere</button><button class="button primary" id="wizard-create" type="button" disabled>Crea la sala</button></div></section>`);
        document.querySelector('#wizard-back').addEventListener('click', () => { wizard.step = 1; renderStep1(); });
        (async () => { try { const blocks = await api('/api/hitster/music/blocks?active=true'); document.querySelector('#hitster-catalog-note').textContent = blocks.length ? 'Selecciona el bloc de cançons per aquesta partida.' : 'No hi ha cap bloc musical actiu.'; document.querySelector('#hitster-blocks').innerHTML = blocks.map(item => `<button type="button" class="setup-playlist" data-block="${esc(item.id)}"><span><strong>${esc(item.name)}</strong><small>Bloc musical Hitster</small></span><b>${item.trackCount} <small>cançons</small></b></button>`).join('') || '<span class="empty">No hi ha blocs disponibles.</span>'; document.querySelectorAll('[data-block]').forEach(button => button.addEventListener('click', () => { wizard.block = blocks.find(item => item.id === button.dataset.block); wizard.config.blockId = wizard.block.id; document.querySelectorAll('[data-block]').forEach(item => item.classList.toggle('selected', item === button)); document.querySelector('#wizard-create').disabled = false; })); const button = document.querySelector('#wizard-create'); button.addEventListener('click', async () => { if (!wizard.block || creating) return; creating = true; button.disabled = true; showLoading('Creant la sala...'); try { const game = await api('/api/games', json({ gameType: 'hitster-music', config: { difficulty: wizard.config.difficulty, songSeconds: parse(wizard.config.songSeconds), blockId: wizard.block.id }, players: [] })); wizard.game = game; wizard.gameId = game.id; wizard.step = 3; history.replaceState(null, '', adminUrl(`?setup=${encodeURIComponent(game.id)}`)); renderStep3(); } catch (error) { document.querySelector('#wizard-status').textContent = error.message; button.disabled = false; } finally { creating = false; hideLoading(); } }); } catch (error) { document.querySelector('#wizard-status').textContent = error.message; } })();
        return;
      }
      frame('Nova partida', `<section class="panel wizard-panel"><div class="eyebrow">Pas 2</div><h2>Catàleg Hitster BSO</h2><p class="form-hint" id="hitster-catalog-note">Comprovant les entrades actives del catàleg...</p><p class="form-hint wizard-error" id="wizard-status" role="alert"></p><div class="wizard-actions"><button class="button secondary" id="wizard-back" type="button">Enrere</button><button class="button primary" id="wizard-create" type="button" disabled>Crea la sala</button></div></section>`);
      document.querySelector('#wizard-back').addEventListener('click', () => { wizard.step = 1; renderStep1(); });
      (async () => { try { const entries = await api('/api/hitster/soundtracks?active=true'); document.querySelector('#hitster-catalog-note').textContent = `S’utilitzaran totes les ${entries.length} entrades actives del catàleg Hitster.`; const button = document.querySelector('#wizard-create'); button.disabled = !entries.length; if (!entries.length) document.querySelector('#wizard-status').textContent = 'El catàleg no té cap entrada activa.'; button.addEventListener('click', async () => { if (creating || !entries.length) return; creating = true; button.disabled = true; showLoading('Creant la sala...'); try { const game = await api('/api/games', json({ gameType: 'hitster-bso', config: { difficulty: wizard.config.difficulty, songSeconds: parse(wizard.config.songSeconds) }, players: [] })); wizard.game = game; wizard.gameId = game.id; wizard.step = 3; history.replaceState(null, '', adminUrl(`?setup=${encodeURIComponent(game.id)}`)); renderStep3(); } catch (error) { document.querySelector('#wizard-status').textContent = error.message; button.disabled = false; } finally { creating = false; hideLoading(); } }); } catch (error) { document.querySelector('#wizard-status').textContent = error.message; } })();
      return;
    }
    const range = songLimits();
    if (wizard.filterLimits === undefined) wizard.filterLimits = true;
    wizard.search = wizard.search || '';
    const visiblePlaylists = () => {
      const query = wizard.search.trim().toLowerCase();
      return playlists.filter(item => (!range || !wizard.filterLimits || (Number(item.songCount) >= range.min && Number(item.songCount) <= range.max)) && (!query || `${item.name} ${item.description || ''}`.toLowerCase().includes(query)));
    };
    const listHtml = () => {
      const items = visiblePlaylists();
      if (items.length) return items.map(item => { const issue = playlistIssue(item); const selected = wizard.playlist?.id === item.id && !issue; return `<button type="button" class="setup-playlist ${selected ? 'selected' : ''}" data-playlist="${esc(item.id)}" ${issue ? 'disabled aria-disabled="true"' : ''}><span><strong>${esc(item.name)}</strong><small>${esc(issue || item.description || 'Playlist de Spotify')}</small></span><b>${esc(item.songCount)} <small>cançons</small></b></button>`; }).join('');
      return `<span class="empty">${playlists.length ? 'Cap playlist coincideix amb la cerca o el filtre.' : playlistLoadError || 'No s’ha trobat cap playlist al teu compte de Spotify.'}</span>`;
    };
    const notice = () => range ? (wizard.filterLimits ? `Filtre actiu: només es mostren les playlists amb entre ${range.min} i ${range.max} cançons.` : `Filtre desactivat: es mostren totes les playlists, també les de fora de ${range.min}–${range.max} cançons.`) : 'Aquest joc no té límit de cançons: es mostren totes les teves playlists.';
    const sampleNote = () => range && wizard.playlist && Number(wizard.playlist.songCount) > range.max ? ` Aquesta playlist té ${wizard.playlist.songCount} cançons: se’n triaran ${range.max} a l’atzar.` : '';
    const list = listHtml();
    if (wizard.playlist && playlistIssue(wizard.playlist)) wizard.playlist = null;
    if (wizard.playlistDisplayFor !== wizard.gameType) { wizard.playlistDisplayFor = wizard.gameType; wizard.playlistDisplay = { show: false, onlyDiscovered: false, ...(catalog.games.find(item => item.id === wizard.gameType)?.playlistDisplay || {}) }; }
    const customNotice = isHitsterCustom() ? '<p class="wizard-hint">MusicBrainz és un servei gratuït. Verificarem cada cançó abans de reproduir-la amb el correu de l’administrador; les cançons dubtoses s’ometran automàticament.</p>' : '';
    frame('Nova partida', `<section class="panel wizard-panel"><div class="eyebrow">Pas 2</div><h2>Quina música sona?</h2><div class="playlist-tools"><input type="search" id="playlist-search" placeholder="Cerca una playlist..." value="${esc(wizard.search)}" autocomplete="off" />${range ? `<label class="wizard-check playlist-filter"><input type="checkbox" id="playlist-filter" ${wizard.filterLimits ? 'checked' : ''} /><span>Filtre ${range.min}–${range.max}</span></label>` : ''}</div><p class="form-hint" id="playlist-range">${esc(notice() + sampleNote())}</p>${customNotice}<div class="setup-playlist-list" id="setup-playlists">${list}</div>${`<h2 class="wizard-subtitle">Mostrar la playlist</h2><div class="wizard-fields wizard-fields-single"><label class="wizard-check"><input type="checkbox" id="pd-show" ${wizard.playlistDisplay.show ? 'checked' : ''} /><span>Mostrar playlist</span></label><label class="wizard-check"><input type="checkbox" id="pd-only" ${wizard.playlistDisplay.onlyDiscovered ? 'checked' : ''} ${wizard.playlistDisplay.show ? '' : 'disabled'} /><span>Mostrar només cançons ja descobertes</span></label><small class="wizard-hint">${isDiscovery() ? 'Si es mostra, la pantalla de TV té un QR amb la llista de cançons.' : 'Si es mostra, els jugadors poden veure la llista de cançons des del cartró amb un botó a dalt a la dreta.'}</small></div>`}<p class="form-hint wizard-error" id="wizard-status" role="alert"></p><div class="wizard-actions"><button class="button secondary" id="wizard-back" type="button">Enrere</button><button class="button primary" id="wizard-create" type="button" ${wizard.playlist ? '' : 'disabled'}>${isDiscovery() ? 'Crea la partida' : 'Crea la sala'}</button></div></section>`);
    document.querySelector('#wizard-back').addEventListener('click', () => { wizard.step = 1; renderStep1(); });
    const pdShow = document.querySelector('#pd-show'); const pdOnly = document.querySelector('#pd-only');
    pdShow?.addEventListener('change', () => { wizard.playlistDisplay.show = pdShow.checked; if (!pdShow.checked) { wizard.playlistDisplay.onlyDiscovered = false; pdOnly.checked = false; } pdOnly.disabled = !pdShow.checked; });
    pdOnly?.addEventListener('change', () => { wizard.playlistDisplay.onlyDiscovered = pdShow.checked && pdOnly.checked; });
    const bindPlaylists = () => document.querySelectorAll('.setup-playlist:not([disabled])').forEach(button => button.addEventListener('click', () => { wizard.playlist = playlists.find(item => item.id === button.dataset.playlist) || null; document.querySelectorAll('.setup-playlist').forEach(item => item.classList.toggle('selected', item === button)); document.querySelector('#wizard-create').disabled = !wizard.playlist; document.querySelector('#wizard-status').textContent = ''; document.querySelector('#playlist-range').textContent = notice() + sampleNote(); }));
    const refreshList = () => { document.querySelector('#setup-playlists').innerHTML = listHtml(); document.querySelector('#playlist-range').textContent = notice() + sampleNote(); bindPlaylists(); };
    document.querySelector('#playlist-search').addEventListener('input', event => { wizard.search = event.target.value; refreshList(); });
    document.querySelector('#playlist-filter')?.addEventListener('change', event => { wizard.filterLimits = event.target.checked; refreshList(); });
    bindPlaylists();
    document.querySelector('#wizard-create').addEventListener('click', async () => {
      if (!wizard.playlist || creating) return;
      creating = true; const button = document.querySelector('#wizard-create'); const status = document.querySelector('#wizard-status');
      button.disabled = true; status.textContent = '';
      showLoading(isDiscovery() ? 'Creant la partida...' : 'Creant la sala...');
      try {
        const selected = wizard.playlist;
        const game = await api('/api/games', json({ gameType: wizard.gameType, config: { ...(isDiscovery() ? {} : numericConfig()), lyrics: wizard.config.lyricsOn ? wizard.config.lyrics : 'off' }, playlistDisplay: wizard.playlistDisplay, playlistId: selected.id, playlistName: selected.name, playlistDescription: selected.description, spotifyUrl: selected.spotifyUrl, songCount: selected.songCount, players: [], cardFields: ['number', 'title', 'artist'] }));
        if (isDiscovery()) { location.href = adminUrl(`?admin=${encodeURIComponent(game.id)}`); return; }
        wizard.game = game; wizard.gameId = game.id; wizard.step = 3;
        history.replaceState(null, '', adminUrl(`?setup=${encodeURIComponent(game.id)}`));
        renderStep3();
      } catch (error) { status.textContent = error.message; button.disabled = false; } finally { creating = false; hideLoading(); }
    });
  };

  // Descàrrega de lletres per lots amb comptador; no bloqueja mai l'inici de la partida.
  let lyricsRun = 0;
  const prefetchLyrics = async (id, mode) => {
    const box = document.querySelector('#lyrics-progress'); const run = ++lyricsRun;
    if (!box || mode === 'off') return;
    box.hidden = false; box.innerHTML = '<div class="lyrics-progress-head"><span>Lletres: preparant…</span></div>';
    let timedBatches = 0; let timedMs = 0; let timedSongs = 0;
    const paint = p => {
      const percent = p.total ? Math.round(p.done * 100 / p.total) : 0;
      const finished = p.done >= p.total;
      if (p.fetched > 0) { timedBatches++; timedMs += p.tookMs; timedSongs += p.fetched; }
      const seconds = !finished && timedBatches >= 2 && timedSongs ? Math.max(1, Math.ceil(timedMs / timedSongs * p.pending / 1000)) : 0;
      const notes = [seconds ? `Falten ~${seconds} s` : '', p.missing ? `${p.missing} sense lletra` : ''].filter(Boolean).join(' · ');
      box.innerHTML = `<div class="lyrics-progress-head"><span>${finished ? 'Lletres llestes' : 'Lletres'}</span><b>${p.done}/${p.total}</b></div><div class="lyrics-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${p.total}" aria-valuenow="${p.done}"><i style="width:${percent}%"></i></div>${notes ? `<small>${esc(notes)}</small>` : ''}`;
    };
    // Espera amb compte enrere visible; es talla si arriba una precàrrega nova o es canvia de pantalla.
    const waitWithCountdown = async ms => {
      const until = Date.now() + ms;
      while (run === lyricsRun && document.querySelector('#lyrics-progress') === box && Date.now() < until) {
        const head = box.querySelector('.lyrics-progress-head span');
        if (head) head.textContent = `Lletres en pausa (LRCLIB) · ${Math.max(1, Math.ceil((until - Date.now()) / 1000))} s`;
        await new Promise(resolve => setTimeout(resolve, Math.min(1000, Math.max(50, until - Date.now()))));
      }
    };
    try {
      await runLyricsPrefetch({
        fetchBatch: offset => api(`/api/games/${id}/lyrics/prefetch`, json({ offset })),
        onProgress: (progress, { empty } = {}) => { if (empty) box.hidden = true; else paint(progress); },
        onPause: () => {},
        wait: waitWithCountdown,
        isCurrent: () => run === lyricsRun && document.querySelector('#lyrics-progress') === box
      });
    } catch (error) { if (run === lyricsRun) box.innerHTML = `<div class="lyrics-progress-head"><span>Lletres no disponibles</span></div><small>${esc(error.message)}. Pots començar igualment.</small>`; }
  };

  const renderStep3 = () => {
    const id = wizard.gameId;
    frame(`Sala ${id} preparada`, `<section class="setup-layout"><section class="panel setup-playlists"><div class="setup-playlist-header"><div><div class="eyebrow">Pas 3</div><h2>Tot a punt</h2></div><button class="button primary setup-start" id="start-game" type="button">Inici Partida</button></div><div class="room-code-card"><span>Codi de sala</span><strong>${esc(id)}</strong></div><p class="wizard-recap" id="wizard-recap"></p><div class="lyrics-progress" id="lyrics-progress" role="status" hidden></div><p class="form-hint" id="setup-status"></p></section><aside class="panel setup-participants"><div class="eyebrow">Sala en directe</div><h2>Jugadors connectats</h2><div id="setup-players"><span class="empty">Encara no s’ha connectat ningú.</span></div></aside></section>`);
    const render = data => {
      wizard.game = data;
      const recap = document.querySelector('#wizard-recap'); const config = data.config || {};
      if (recap) recap.textContent = data.gameType === 'hitster-bso' ? `Hitster BSO · ${config.difficulty === 'expert' ? 'Expert' : 'Basic'} · ${config.songSeconds} segons · Catàleg Hitster` : data.gameType === 'hitster-music' ? `Hitster musical · ${config.difficulty === 'expert' ? 'Expert' : 'Basic'} · ${config.songSeconds} segons · ${data.playlist?.name || 'Bloc musical'}` : data.gameType === 'hitster-custom' ? `Hitster Custom · ${config.difficulty === 'expert' ? 'Expert' : 'Basic'} · ${config.songSeconds} segons · ${data.playlist?.name || 'Playlist de Spotify'}` : `Bingo · ${config.rows}×${config.columns} · ${config.numbersPerRow} cançons per fila · ${data.playlist?.name || 'Playlist de Spotify'} · lletra: ${(lyricsModes.find(([value]) => value === config.lyrics) || lyricsModes[0])[1].toLowerCase()}`;
      const players = document.querySelector('#setup-players');
      if (players) players.innerHTML = data.players.length ? data.players.map(player => `<div class="setup-player"><i></i><span>${esc(player.name)}</span></div>`).join('') : '<span class="empty">Encara no s’ha connectat ningú.</span>';
      const startButton = document.querySelector('#start-game'); const connected = data.players.filter(player => player.connected).length;
      if (startButton && !starting) { startButton.disabled = connected === 0; startButton.textContent = connected ? `Inici Partida · ${connected} ${connected === 1 ? 'jugador' : 'jugadors'}` : 'Inici Partida'; }
      const hint = document.querySelector('#setup-status');
      if (hint && !starting) { if (connected === 0) hint.textContent = 'Cal almenys un jugador connectat per començar.'; else if (hint.textContent === 'Cal almenys un jugador connectat per començar.') hint.textContent = ''; }
    };
    render(wizard.game);
    if (!['hitster-bso', 'hitster-music', 'hitster-custom'].includes(wizard.game?.gameType)) prefetchLyrics(id, wizard.game?.config?.lyrics);
    document.querySelector('#launch-tv')?.addEventListener('click', event => launchLinkedTv(id, event.currentTarget));
    document.querySelector('#pair-tv')?.addEventListener('click', () => pairTvDialog(id));
    document.querySelector('#start-game').addEventListener('click', async () => {
      const button = document.querySelector('#start-game'); const status = document.querySelector('#setup-status');
      starting = true; button.disabled = true; button.textContent = 'Iniciant...'; status.textContent = 'Preparant els cartrons...';
      try { await api(`/api/games/${id}/start`, json({})); location.href = adminUrl(`?admin=${encodeURIComponent(id)}`); }
      catch (error) { starting = false; render(wizard.game); status.textContent = error.message; }
    });
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = setInterval(async () => { try { render(await api(`/api/games/${id}`)); } catch {} }, 500);
  };

  if (wizard.step === 3) renderStep3(); else renderStep1();
}

async function legacyHostView(id) {
  document.title = 'Admin · Bingo Musical';
  let game = await api(`/api/games/${id}`); state.game = game;
  const spotify = await api('/api/spotify/status');
  app.innerHTML = `<main><div class="game-head"><div><div class="eyebrow">Panell d’administració · <span class="room-code">${id}</span></div><h1 style="margin:10px 0 0;font-size:2.8rem;letter-spacing:-.06em">Controla la partida.</h1><p class="game-playlist">Playlist: <strong>${esc(game.playlist.name)}</strong> · ${game.playlist.songCount} temes</p></div><div class="host-actions"><button class="button secondary" id="spotify-login">${spotify.authenticated ? 'Reconnectar Spotify' : 'Connectar Spotify'}</button><button class="button secondary" id="sync-playlist">Sincronitzar playlist</button>${isAdminPc ? '<button class="button secondary" id="launch-tv" type="button">Llençar SmartTV</button>' : ''}<button class="button secondary" id="new-room">Nova partida</button></div></div><div class="admin-layout"><section class="panel"><div class="current-song"><div class="label">Cançó privada de l’administrador</div><div class="current-number" id="current-number"></div><h2 id="current-title">Preparats?</h2><p id="current-artist">El primer tema encara està per descobrir.</p><div class="song-owners"><strong>La tenen al cartró:</strong><span id="current-owners">—</span></div></div><div class="stats"><div class="stat"><b id="draw-count">0</b><span>cançons sonades</span></div><div class="stat"><b id="connected-count">0/${game.players.length}</b><span>jugadors connectats</span></div></div><div class="admin-controls"><button class="button secondary" id="pause-song">Pausar</button><button class="button secondary" id="reveal-song">Ha estat endevinada!!</button><button class="button primary draw-button" id="draw-song">Següent cançó</button></div><div class="history"><h3>Historial de la partida</h3><div class="history-list" id="history-list"><span class="empty">Encara no hi ha cançons.</span></div></div></section></div></main>`;
  const render = data => { state.game = data; const last = data.drawn.at(-1); const revealButton = document.querySelector('#reveal-song'); const drawButton = document.querySelector('#draw-song'); const owners = last ? data.players.filter(player => player.card?.cells?.some(cell => !cell.empty && String(cell.number) === String(last.playlistNumber))).map(player => player.name) : []; document.querySelector('#current-number').textContent = last ? `Número ${last.playlistNumber}` : ''; document.querySelector('#current-title').textContent = last?.title || 'Preparats?'; document.querySelector('#current-artist').textContent = last?.artist || 'El primer tema encara està per descobrir.'; document.querySelector('#current-owners').textContent = owners.length ? owners.join(', ') : (last ? 'Cap jugador connectat amb aquest tema' : '—'); document.querySelector('#draw-count').textContent = data.drawn.length; document.querySelector('#connected-count').textContent = `${data.players.filter(p=>p.connected).length}/${data.players.length}`; document.querySelector('#pause-song').textContent = data.paused ? 'Reprendre' : 'Pausar'; document.querySelector('#pause-song').disabled = !last; revealButton.disabled = data.revealed || !last; revealButton.textContent = data.revealed ? 'Endevinada ✓' : 'Ha estat endevinada!!'; revealButton.classList.toggle('feedback-success', data.revealed); drawButton.disabled = false; document.querySelector('#history-list').innerHTML = data.drawn.length ? data.drawn.slice().reverse().map(s=>`<span class="history-chip"><b>${esc(s.playlistNumber || s.number)}</b> · ${esc(s.title)} <small>${esc(s.artist)}</small></span>`).join('') : '<span class="empty">Encara no hi ha cançons.</span>'; };
  render(game);
  document.querySelector('#spotify-login').addEventListener('click', async () => { try { await connectSpotify(adminUrl(`?admin=${id}`)); } catch (error) { alert(error.message); } });
  document.querySelector('#sync-playlist').addEventListener('click', async () => { const button = document.querySelector('#sync-playlist'); button.disabled = true; button.textContent = 'Sincronitzant...'; try { const result = await api('/api/spotify/sync-playlist', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({playlistId:game.playlist.id})}); button.textContent = `Playlist sincronitzada ✓ (${result.count})`; button.classList.add('feedback-success'); } catch (error) { button.disabled = false; button.textContent = 'Sincronitzar playlist'; alert(error.message); } });
  document.querySelector('#launch-tv')?.addEventListener('click', event => launchLinkedTv(id, event.currentTarget));
  document.querySelector('#pause-song').addEventListener('click', async () => { try { render(await api(`/api/games/${id}/${state.game.paused ? 'resume' : 'pause'}`, {method:'POST'})); } catch (error) { alert(error.message); } });
  document.querySelector('#reveal-song').addEventListener('click', async () => { const button = document.querySelector('#reveal-song'); button.disabled = true; button.classList.add('feedback-loading'); button.textContent = 'Revelant...'; try { render(await api(`/api/games/${id}/reveal`, {method:'POST'})); button.classList.remove('feedback-loading'); button.classList.add('feedback-success'); } catch (error) { button.disabled = false; button.classList.remove('feedback-loading'); button.classList.add('feedback-error'); button.textContent = 'Error en revelar'; setTimeout(() => { button.classList.remove('feedback-error'); button.textContent = 'Ha estat endevinada!!'; }, 1800); alert(error.message); } });
  document.querySelector('#draw-song').addEventListener('click', async () => { const button = document.querySelector('#draw-song'); button.disabled = true; button.classList.add('feedback-loading'); button.textContent = 'Reproduint...'; try { const updated = await api(`/api/games/${id}/draw`, {method:'POST'}); render(updated); button.classList.remove('feedback-loading'); button.classList.add('feedback-success'); button.textContent = 'Cançó sonant ✓'; setTimeout(() => { button.classList.remove('feedback-success'); button.textContent = 'Següent cançó'; }, 1800); } catch (error) { button.disabled = false; button.classList.remove('feedback-loading'); button.classList.add('feedback-error'); button.textContent = 'Error en reproduir'; setTimeout(() => { button.classList.remove('feedback-error'); button.textContent = 'Següent cançó'; }, 1800); alert(error.message); } });
  document.querySelector('#new-room').addEventListener('click', () => location.href = adminUrl());
  pollTimer = setInterval(async () => { try { render(await api(`/api/games/${id}`)); } catch {} }, 1800);
}

async function hitsterAdminView(id, first) {
  const music = first.gameType === 'hitster-music';
  const custom = first.gameType === 'hitster-custom';
  document.title = `${custom ? 'Hitster Custom' : music ? 'Hitster musical' : 'Hitster BSO'} · Administració`;
  state.game = first;
  app.innerHTML = `<main class="admin-page hitster-admin"><div class="game-head admin-head"><div><div class="eyebrow">Hitster BSO · Sala <span class="room-code">${esc(id)}</span></div><h1>La partida està en joc.</h1><p class="game-playlist">Catàleg Hitster · Basic · ${esc(first.config?.songSeconds || 25)} segons</p></div><div class="host-actions">${isAdminPc ? '<button class="button secondary" id="launch-tv" type="button">Llençar SmartTV</button>' : ''}<button class="button secondary" id="pair-tv" type="button">Vincular TV</button><button class="button danger" id="finish-game" type="button">Finalitzar partida</button></div></div><div class="admin-dashboard"><section class="panel admin-main"><div class="current-song"><div class="label">Pregunta actual</div><div id="hitster-color" class="hitster-color-badge">Preparats?</div><h2 id="hitster-question" aria-live="polite">Prem «Nova pregunta» per començar.</h2><p id="hitster-solution" class="current-song-meta"></p><div id="hitster-countdown" class="hitster-countdown" aria-live="off"></div></div><div class="admin-controls"><button class="button primary" id="hitster-round" type="button">Nova pregunta</button></div><div id="hitster-answers" class="hitster-answers"><span class="empty">Encara no hi ha cap ronda.</span></div></section><aside class="panel admin-participants"><div class="eyebrow">Sala en directe</div><h2>Participants</h2><div id="admin-players" class="participant-list"></div></aside></div></main>`;
  const render = data => {
    state.game = data;
    const round = data.hitster?.round;
    const prepare = data.hitster?.round?.prepare || data.hitster?.prepare;
    const preparing = prepare?.status === 'preparing';
    const prepareFailed = prepare?.status === 'failed';
    const visibleRound = preparing || prepareFailed ? null : round;
    const color = document.querySelector('#hitster-color'); const question = document.querySelector('#hitster-question'); const solution = document.querySelector('#hitster-solution'); const answers = document.querySelector('#hitster-answers'); const button = document.querySelector('#hitster-round');
    color.textContent = visibleRound ? ({ green: 'Verd', pink: 'Rosa', purple: 'Morat', yellow: 'Groc', blue: 'Blau' }[visibleRound.color] || visibleRound.color) : 'Preparats?'; color.className = `hitster-color-badge ${visibleRound?.color || ''}`;
    question.textContent = preparing ? 'Preparant la cançó...' : prepareFailed ? (prepare.message || 'No hi ha cap cançó vàlida.') : visibleRound?.question?.text || 'Prem «Nova pregunta» per començar.';
    const remaining = visibleRound ? Math.max(0, Math.ceil((visibleRound.deadlineAt - Date.now()) / 1000)) : 0; document.querySelector('#hitster-countdown').textContent = visibleRound?.status === 'answering' ? `${remaining} s` : visibleRound ? 'Temps acabat' : '';
    solution.innerHTML = visibleRound?.solution ? hitsterSolutionHtml(visibleRound.solution) : visibleRound?.soundtrack ? `BSO: ${esc(visibleRound.soundtrack.trackTitle)}` : '';
    const pending = (visibleRound?.answers || []).some(answer => (answer.validationStatus || answer.status) === 'pending');
    button.disabled = Boolean(visibleRound?.status === 'answering') || data.status === 'finished' || preparing; button.textContent = data.status === 'finished' ? 'Partida finalitzada' : preparing ? 'Preparant...' : visibleRound && visibleRound.status !== 'answering' ? 'Continua' : 'Nova pregunta';
    answers.innerHTML = visibleRound ? ((visibleRound.answers || []).length ? visibleRound.answers.map(answer => { const status = answer.validationStatus || answer.status; const pending = status === 'pending'; const ok = (answer.validatedCorrect ?? answer.correct) === true; const ledger = data.hitster?.correctColors?.[answer.playerId] || []; const ledgerHasColor = ledger.includes(visibleRound.color); const validationControls = visibleRound.status !== 'answering' ? `<span class="hitster-validation-controls"><button class="button secondary small-button" data-validate-player="${esc(answer.playerId)}" data-validate-correct="true">Correcta</button><button class="button danger small-button" data-validate-player="${esc(answer.playerId)}" data-validate-correct="false">Incorrecta</button></span>` : ''; return `<div class="hitster-answer-row ${ok ? 'is-valid' : ''} ${pending ? 'is-pending' : ''}"><strong>${esc(answer.playerName)}</strong><span>${esc(String(answer.value))}</span><small>Auto: ${answer.automaticCorrect === null ? 'manual' : answer.automaticCorrect ? 'OK' : 'KO'}</small><b class="answer-${esc(status)}">${esc(status)}</b>${validationControls}<button class="button secondary small-button ${ledgerHasColor ? 'feedback-success' : ''}" data-ledger-player="${esc(answer.playerId)}" data-ledger-color="${esc(visibleRound.color)}">${ledgerHasColor ? 'Color encertat ✓' : 'Apuntar color encertat'}</button></div>`; }).join('') : '<span class="empty">Encara no ha contestat ningú.</span>') : `<span class="empty">${preparing ? 'Preparant la cançó...' : prepareFailed ? esc(prepare.message || 'No hi ha cap cançó vàlida.') : 'Encara no hi ha cap ronda.'}</span>`;
    document.querySelector('#admin-players').innerHTML = data.players.map(player => { const answered = Boolean(visibleRound?.answeredPlayerIds?.includes(player.id)); return `<div class="admin-player ${player.connected ? 'is-connected' : ''}"><span class="player-dot ${player.connected ? 'connected' : ''}"></span><strong>${esc(player.name)}</strong><small>${answered ? 'Ha contestat' : 'Pendent'}</small></div>`; }).join('');
  };
  render(first);
  let adminMutationInFlight = false;
  let adminPollInFlight = false;
  let adminViewRevision = 0;
  const refreshAdmin = async () => {
    if (adminMutationInFlight || adminPollInFlight) return;
    adminPollInFlight = true;
    const revision = ++adminViewRevision;
    try {
      const next = await api(`/api/games/${id}`);
      if (revision === adminViewRevision) render(next);
    } catch {}
    finally { adminPollInFlight = false; }
  };
  const runAdminMutation = async request => {
    adminMutationInFlight = true;
    const revision = ++adminViewRevision;
    try {
      const next = await request();
      if (revision === adminViewRevision) render(next);
    } finally {
      adminMutationInFlight = false;
      refreshAdmin();
    }
  };
  document.querySelector('#hitster-answers').addEventListener('click', async event => {
    const validation = event.target.closest('[data-validate-player]');
    if (validation) {
      validation.disabled = true;
      try { await runAdminMutation(() => api(`/api/games/${id}/hitster/resolve`, json({ playerId: validation.dataset.validatePlayer, correct: validation.dataset.validateCorrect === 'true' }))); }
      catch (error) { validation.disabled = false; alert(error.message); }
      return;
    }
    const control = event.target.closest('[data-ledger-player]');
    if (!control) return;
    control.disabled = true;
    try { await runAdminMutation(() => api(`/api/games/${id}/hitster/ledger`, json({ playerId: control.dataset.ledgerPlayer, color: control.dataset.ledgerColor }))); }
    catch (error) { control.disabled = false; alert(error.message); }
  });
  document.querySelector('#launch-tv')?.addEventListener('click', event => launchLinkedTv(id, event.currentTarget));
  document.querySelector('#pair-tv')?.addEventListener('click', () => pairTvDialog(id));
  document.querySelector('#hitster-round').addEventListener('click', async () => { const button = document.querySelector('#hitster-round'); button.disabled = true; button.textContent = custom ? 'Preparant cançó...' : 'Preparant...'; try { await runAdminMutation(() => api(`/api/games/${id}/hitster/round`, { method: 'POST' })); } catch (error) { button.disabled = false; button.textContent = 'Nova pregunta'; alert(error.message); } });
  document.querySelector('#finish-game').addEventListener('click', async () => { try { await api(`/api/games/${id}/close`, { method: 'POST' }); location.href = adminUrl(); } catch (error) { alert(error.message); } });
  pollTimer = setInterval(refreshAdmin, 1000);
}

async function hostView(id) {
  document.title = 'Control · Bingo Musical';
  let game = await api(`/api/games/${id}`); state.game = game;
  if (game.gameType === 'karaoke') return karaokeAdminView(id, game);
  if (['hitster-bso', 'hitster-music', 'hitster-custom'].includes(game.gameType)) return hitsterAdminView(id, game);
  const spotify = await api('/api/spotify/status');
  const noPlayers = game.gameType === 'discovery';
  app.innerHTML = `<main class="admin-page" data-game-state="${esc(game.status)}"><div class="game-head admin-head"><div><div class="eyebrow">Control de la partida${noPlayers ? ' · Descobriment' : ` · <span class="room-code">${esc(id)}</span>`}</div><h1>La partida està en joc.</h1><p class="game-playlist">Playlist: <strong>${esc(game.playlist.name)}</strong> · ${game.playlist.songCount} cançons</p></div><div class="host-actions">${isAdminPc ? '<button class="button secondary" id="launch-tv" type="button">Llençar SmartTV</button>' : ''}<button class="button secondary" id="pair-tv" type="button">Vincular TV</button><button class="button secondary" id="new-room">Nova partida</button><button class="button danger" id="finish-game" type="button">Finalitzar partida</button></div></div><p id="admin-feedback" class="live-message" role="status" aria-live="polite"></p>${deviceSelectorHtml()}<div class="admin-dashboard ${noPlayers ? 'is-solo' : ''}"><section class="panel admin-main"><div class="current-song"><div class="label">Cançó que està sonant</div><div class="current-number" id="current-number"></div><h2 id="current-title">Preparats?</h2><p class="current-song-meta"><span id="current-year"></span><span id="current-artist">Esperant la primera cançó.</span></p><div class="song-owners" ${noPlayers ? 'hidden' : ''}><strong>La tenen al cartró:</strong><span id="current-owners">—</span></div><button class="button primary reveal-admin" id="reveal-song" type="button">Revela</button></div><div class="admin-controls radio-controls"><button class="button secondary" id="pause-song" type="button">⏸ Pausa</button><button class="button secondary" id="resume-song" type="button">▶ Play</button><button class="button primary draw-button" id="draw-song" type="button">⏭ Next</button></div>${game.config?.lyrics && game.config.lyrics !== 'off' ? `<div class="lyrics-sync"><span>Sincronització de la lletra</span><button class="button secondary" id="lyrics-earlier" type="button">− 0,5 s</button><b id="lyrics-offset">${((game.playback?.offsetMs || 0) / 1000).toFixed(1).replace('.', ',')} s</b><button class="button secondary" id="lyrics-later" type="button">+ 0,5 s</button></div>` : ''}<div class="history"><div class="history-heading"><h3>Cançons que han sonat</h3><span id="draw-count">0</span></div><div class="history-list" id="history-list"><span class="empty">Encara no hi ha cançons.</span></div></div></section><aside class="panel admin-participants" ${noPlayers ? 'hidden' : ''}><div class="eyebrow">Sala en directe</div><h2>Participants</h2><div class="participant-list" id="admin-players"></div></aside></div></main>`;
  const render = data => { window.deviceSelectorUpdate?.(data); state.game = data; document.querySelector('.admin-page')?.setAttribute('data-game-state', data.paused ? 'paused' : data.status); const last = data.drawn.at(-1); const drawnNumbers = new Set(data.drawn.map(song => String(song.playlistNumber || song.number))); const owners = last ? data.players.filter(player => player.card?.cells?.some(cell => !cell.empty && String(cell.number) === String(last.playlistNumber))).map(player => player.name) : []; document.querySelector('#current-number').textContent = last ? `${noPlayers ? 'Número' : 'Bingo'} ${last.playlistNumber}` : ''; document.querySelector('#current-title').textContent = last?.title || 'Preparats?'; document.querySelector('#current-year').textContent = last?.year || ''; document.querySelector('#current-artist').textContent = last?.artist || 'Esperant la primera cançó.'; document.querySelector('#current-owners').textContent = owners.length ? owners.join(', ') : (last ? 'Cap participant la té al cartró' : '—'); document.querySelector('#draw-count').textContent = data.drawn.length; document.querySelector('#admin-players').innerHTML = data.players.length ? data.players.map(player => { const marked = player.card?.cells?.filter(cell => !cell.empty && drawnNumbers.has(String(cell.number))).length || 0; return `<div class="admin-player ${player.connected ? 'is-connected' : ''}"><span class="player-dot ${player.connected ? 'connected' : ''}"></span><strong>${esc(player.name)}</strong><span class="marked-count">${marked} marcades</span></div>`; }).join('') : '<span class="empty">Encara no hi ha participants.</span>'; document.querySelector('#pause-song').disabled = !last || data.paused; document.querySelector('#resume-song').disabled = !last || !data.paused; document.querySelector('#draw-song').disabled = data.drawn.length >= data.maxSongs; const revealButton = document.querySelector('#reveal-song'); revealButton.disabled = !last || data.revealed; revealButton.textContent = data.revealed ? 'Cançó revelada ✓' : 'Revela'; document.querySelector('#history-list').innerHTML = data.drawn.length ? data.drawn.slice().sort((a,b) => Number(a.playlistNumber || a.number) - Number(b.playlistNumber || b.number)).map(song => `<div class="history-row"><b>${esc(song.playlistNumber || song.number)}</b><span>${esc(song.title)}</span><small>${esc(song.artist)}${song.year ? ` · ${esc(song.year)}` : ''}</small></div>`).join('') : '<span class="empty">Encara no hi ha cançons.</span>'; };
  render(game);
  mountDeviceSelector(id, game);
  document.querySelector('#launch-tv')?.addEventListener('click', event => launchLinkedTv(id, event.currentTarget));
  document.querySelector('#pair-tv')?.addEventListener('click', () => pairTvDialog(id));
  document.querySelector('#new-room').addEventListener('click', () => location.href = adminUrl());
  for (const [selector, deltaMs] of [['#lyrics-earlier', -500], ['#lyrics-later', 500]]) document.querySelector(selector)?.addEventListener('click', async () => { try { const result = await api(`/api/games/${id}/lyrics/offset`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ deltaMs }) }); document.querySelector('#lyrics-offset').textContent = `${(result.offsetMs / 1000).toFixed(1).replace('.', ',')} s`; } catch (error) { alert(error.message); } });
  const runControl = async (selector, url, pendingText) => { const button = document.querySelector(selector); setButtonFeedback(button, 'pending', pendingText); try { render(await api(url, {method:'POST'})); setButtonFeedback(button, 'success', 'Fet ✓'); liveMessage('#admin-feedback', 'Acció aplicada.', 'success'); setTimeout(() => setButtonFeedback(button, 'idle'), 1200); } catch (error) { setButtonFeedback(button, 'error', 'Torna-ho a provar'); liveMessage('#admin-feedback', error.message, 'error'); setTimeout(() => setButtonFeedback(button, 'idle'), 1800); } };
  document.querySelector('#pause-song').addEventListener('click', () => runControl('#pause-song', `/api/games/${id}/pause`, 'Pausant…'));
  document.querySelector('#resume-song').addEventListener('click', () => runControl('#resume-song', `/api/games/${id}/resume`, 'Reprenent…'));
  document.querySelector('#reveal-song').addEventListener('click', () => runControl('#reveal-song', `/api/games/${id}/reveal`, 'Revelant…'));
  document.querySelector('#draw-song').addEventListener('click', () => runControl('#draw-song', `/api/games/${id}/draw`, 'Reproduint…'));
  document.querySelector('#finish-game').addEventListener('click', async event => {
    if (!confirm('Vols finalitzar la partida? Jugadors i pantalla de TV en seran fora i no es podrà recuperar.')) return;
    const button = event.currentTarget; button.disabled = true;
    try { await api(`/api/games/${id}/close`, {method:'POST'}); if (pollTimer) clearInterval(pollTimer); location.href = adminUrl(); } catch (error) { button.disabled = false; alert(error.message); }
  });
  pollTimer = setInterval(async () => { try { const next = await api(`/api/games/${id}`); if (next.status === 'finished') { clearInterval(pollTimer); alert('Partida finalitzada'); location.href = adminUrl(); return; } render(next); } catch {} }, 1000);
}

async function hitsterScreenView(id, tv = null) {
  document.title = 'Hitster BSO · TV';
  let validationBusy = false;
  let joinUrl = '';
  let joinQr = '';
  let joinQrReady = false;
  const canValidate = Boolean(tv);
  const headers = tv ? { 'X-TV-Session': tv.sessionId, 'X-TV-Secret': tv.secret, 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' };
  const command = async (path, body = null) => api(`/api/games/${id}/${path}`, body === null ? { method: 'POST', headers } : { ...json(body), headers: { ...json(body).headers, ...headers } });
  const prepareJoinQr = async () => {
    try {
      const network = await api('/api/network');
      const isLocalhost = ['localhost', '127.0.0.1', '::1'].includes(location.hostname);
      const joinBase = isLocalhost ? network.origin : location.origin;
      joinUrl = `${joinBase}/player?room=${encodeURIComponent(id)}`;
      await loadScript('/vendor/qrcode.js');
      const qr = qrcode(0, 'M'); qr.addData(joinUrl); qr.make();
      joinQr = qr.createSvgTag({ cellSize: 8, margin: 2, scalable: true, alt: 'QR per unir-se a la partida' });
      joinQrReady = true;
    } catch {
      if (!joinUrl) joinUrl = `${location.origin}/player?room=${encodeURIComponent(id)}`;
    }
  };
  const paint = data => { if (data.status === 'finished') return renderFinished('screen'); const round = data.hitster?.round; const prepare = round?.prepare || data.hitster?.prepare; const preparing = prepare?.status === 'preparing'; const prepareFailed = prepare?.status === 'failed'; const visibleRound = preparing || prepareFailed ? null : round; const labels = { green: 'Verd', pink: 'Rosa', purple: 'Morat', yellow: 'Groc', blue: 'Blau' }; const answered = new Set(visibleRound?.answeredPlayerIds || []); document.querySelector('#hitster-tv-color').textContent = visibleRound ? labels[visibleRound.color] : 'Hitster'; document.querySelector('#hitster-tv-question').textContent = preparing ? 'Preparant la cançó...' : prepareFailed ? (prepare.message || 'No hi ha cap cançó vàlida.') : visibleRound?.question?.text || 'Esperant la següent pregunta…'; document.querySelector('#hitster-tv-countdown').textContent = visibleRound?.status === 'answering' ? `${Math.max(0, Math.ceil((visibleRound.deadlineAt - Date.now()) / 1000))} s` : visibleRound ? 'Respostes revelades' : ''; document.querySelector('#hitster-tv-join').innerHTML = data.status === 'lobby' && joinUrl ? `<div class="screen-qr-head"><div class="eyebrow">Uneix-te a la partida</div>${joinQr ? `<div class="screen-qr-code">${joinQr}</div>` : ''}<strong>Escaneja per triar el teu nom</strong><div class="join-url">${esc(joinUrl)}</div><div class="screen-room-code">Codi de sala <b>${esc(id)}</b></div></div>` : ''; document.querySelector('#hitster-tv-players').innerHTML = data.players.map(player => { const answer = visibleRound?.answers?.find(item => item.playerId === player.id); const status = answer?.validationStatus || answer?.status; const pending = status === 'pending'; const ledger = data.hitster?.correctColors?.[player.id] || []; const colors = ['green', 'pink', 'purple', 'yellow', 'blue'].map(color => `<span class="screen-color-count ${ledger.includes(color) ? 'is-correct' : ''}">${labels[color]} ${ledger.includes(color) ? '1' : '0'}</span>`).join(''); const validationControls = canValidate && visibleRound?.status !== 'answering' ? `<span class="screen-validation-controls"><button class="button secondary small-button" data-screen-validate-player="${esc(player.id)}" data-screen-validate-correct="true">OK</button><button class="button danger small-button" data-screen-validate-player="${esc(player.id)}" data-screen-validate-correct="false">No</button></span>` : ''; return `<div class="screen-player ${answered.has(player.id) ? 'is-answered' : ''} ${ledger.includes(visibleRound?.color) ? 'is-valid' : ''} ${pending ? 'is-pending' : ''}"><span class="player-dot ${player.connected ? 'connected' : ''}></span><strong>${esc(player.name)}</strong><span class="screen-answer">${answer ? (visibleRound.status === 'answering' ? 'Ha contestat' : esc(String(answer.value))) : 'Pendent'}</span>${visibleRound && visibleRound.status !== 'answering' && answer ? `<small class="screen-answer-status answer-${esc(status)}">${esc(status)}</small>` : ''}<span class="screen-colors">${colors}</span>${validationControls}</div>`; }).join(''); const solution = document.querySelector('#hitster-tv-solution'); solution.innerHTML = visibleRound?.solution ? hitsterSolutionHtml(visibleRound.solution) : prepareFailed ? esc(prepare.message || 'No s’ha pogut preparar la cançó.') : ''; const next = document.querySelector('#hitster-tv-next'); if (next) { next.disabled = Boolean(visibleRound?.status === 'answering') || data.status === 'finished' || preparing; next.textContent = data.status === 'finished' ? 'Partida finalitzada' : preparing ? 'Preparant...' : visibleRound && visibleRound.status !== 'answering' ? 'Continua' : 'Nova pregunta'; } };
  app.innerHTML = `<main class="screen-page hitster-screen-page"><section class="screen-layout"><div class="screen-status"><div class="screen-reveal"><span id="hitster-tv-color">Hitster BSO</span><b id="hitster-tv-question">Esperant la següent pregunta…</b><strong id="hitster-tv-countdown"></strong><small id="hitster-tv-solution"></small></div></div><div class="screen-qr"><div id="hitster-tv-join"></div><div class="screen-players-zone"><div class="eyebrow">Jugadors connectats</div><div class="screen-players" id="hitster-tv-players"></div></div>${tv ? '<div class="screen-controls"><button class="button primary" id="hitster-tv-next">Nova pregunta</button></div>' : ''}</div></section></main>`;
  document.querySelector('#hitster-tv-players').addEventListener('click', async event => { const control = event.target.closest('[data-screen-validate-player]'); if (!control) return; validationBusy = true; control.disabled = true; try { paint(await command('hitster/resolve', { playerId: control.dataset.screenValidatePlayer, correct: control.dataset.screenValidateCorrect === 'true' })); } catch (error) { control.disabled = false; alert(error.message); } finally { validationBusy = false; } });
  document.querySelector('#hitster-tv-next')?.addEventListener('click', async () => { try { paint(await command('hitster/round')); } catch (error) { alert(error.message); } });
  const refresh = async () => { try { const data = await api(`/api/games/${id}?view=screen`); if (data.status === 'lobby' && (!joinUrl || !joinQrReady)) await prepareJoinQr(); if (!validationBusy) paint(data); } catch {} }; await refresh(); pollTimer = setInterval(refresh, 1000);
}

async function screenView(id, tv = null) {
  document.title = 'Screen · Bingo Musical';
  const initial = await api(`/api/games/${id}?view=screen`);
  if (['hitster-bso', 'hitster-music', 'hitster-custom'].includes(initial.gameType)) return hitsterScreenView(id, tv);
  const discovery = initial.gameType === 'discovery';
  const karaoke = initial.gameType === 'karaoke';
  const showList = discovery && initial.playlistDisplay?.show;
  const network = await api('/api/network');
  const isLocalhost = ['localhost', '127.0.0.1', '::1'].includes(location.hostname);
  const joinBase = isLocalhost ? network.origin : location.origin;
  const joinUrl = `${joinBase}/player?room=${encodeURIComponent(id)}`;
  let qrSvg = '';
  if (!discovery || showList) {
    await loadScript('/vendor/qrcode.js');
    const qr = qrcode(0, 'M'); qr.addData(joinUrl); qr.make();
    qrSvg = qr.createSvgTag({ cellSize: 8, margin: 2, scalable: true, alt: discovery ? 'QR per veure la llista de cançons' : karaoke ? 'QR per unir-se al karaoke' : 'QR per unir-se a la partida' });
  }
  app.innerHTML = `<main class="screen-page" data-game-state="${esc(initial.status)}"><section class="screen-layout"><div class="screen-status"><div class="screen-state-label" id="screen-state-label" role="status" aria-live="polite">${esc(gameStateLabel(initial.status))}</div><div class="screen-reveal" id="screen-reveal"><span>La cançó sonarà aquí</span><b>Esperant la següent cançó…</b></div><div class="screen-lyrics-zone"><div class="screen-lyrics" id="screen-lyrics" aria-live="off" hidden></div>${showList ? '<div class="screen-songlist" id="screen-songlist" hidden></div>' : ''}</div></div><div class="screen-qr${karaoke ? ' is-karaoke' : ''}">${discovery && !showList ? '' : `<div class="screen-qr-head"><div class="eyebrow">${discovery ? 'Llista de cançons' : karaoke ? 'Uneix-te al karaoke' : 'Uneix-te al bingo musical'}</div><div class="screen-qr-code">${qrSvg}</div><strong>${discovery ? 'Escaneja per veure la llista de cançons' : karaoke ? 'Escaneja per fer peticions' : 'Escaneja per triar el teu nom'}</strong><div class="join-url">${esc(joinUrl)}</div>${!discovery || karaoke ? `<div class="screen-room-code">Codi de sala <b>${esc(id)}</b></div>` : ''}</div>`}<div class="screen-players-zone"><div class="eyebrow" id="screen-zone-title">${discovery ? 'Cançons descobertes' : karaoke ? 'Cua de peticions' : 'Jugadors connectats'}</div><div class="screen-players${karaoke ? ' is-queue' : ''}" id="screen-players"></div></div></div></section></main>`;
  const render = data => { if (data.status === 'finished') return renderFinished('screen'); document.querySelector('.screen-page')?.setAttribute('data-game-state', data.status); document.querySelector('#screen-state-label').textContent = gameStateLabel(data.status); if (discovery) { const found = data.drawn.filter(song => song.title).slice().sort((a, b) => Number(a.playlistNumber) - Number(b.playlistNumber)); document.querySelector('#screen-zone-title').textContent = `Cançons descobertes · ${data.drawn.length} de ${data.maxSongs}`; document.querySelector('#screen-players').innerHTML = showList ? '' : found.map(song => `<div class="screen-player"><b>${esc(song.playlistNumber)}</b> · ${esc(song.title)} <small>${esc(song.artist)}</small></div>`).join(''); } else if (karaoke) { const queue = data.karaoke?.queue || []; document.querySelector('#screen-players').innerHTML = queue.length ? queue.map((item, index) => `<div class="screen-player screen-queue-item"><b>${index + 1}</b><span><strong>${esc(item.title)}</strong><small>${esc(item.artist)}</small><em>Demanada per ${esc(item.name)}</em></span></div>`).join('') : '<div class="screen-queue-empty">Cap petició. Escaneja el QR i fes la teva!</div>'; } else document.querySelector('#screen-players').innerHTML = data.players.map(p=>`<div class="screen-player"><span class="player-dot ${p.connected?'connected':''}"></span>${esc(p.name)}</div>`).join(''); const last = data.drawn.at(-1); const reveal = document.querySelector('#screen-reveal'); if (data.status !== 'playing') { reveal.className = 'screen-reveal'; reveal.innerHTML = '<span>Sala preparada</span><b>Esperant l’inici…</b>'; } else if (data.revealed && last?.title) { reveal.className = 'screen-reveal revealed'; reveal.innerHTML = `${last.image ? `<img src="${esc(last.image)}" alt="" />` : ''}<div class="screen-song-text"><b>${esc(last.title)}</b><strong>${esc(last.artist)}</strong>${last.year && !karaoke ? `<small class="screen-song-year">${esc(last.year)}</small>` : ''}${karaoke && last.requestedBy ? `<small class="screen-song-year">Demanada per ${esc(last.requestedBy)}</small>` : ''}</div>${!karaoke && (last.playlistNumber || last.number) ? `<div class="screen-song-number" aria-label="Número de cançó">${esc(last.playlistNumber || last.number)}</div>` : ''}`; } else if (last?.title) { reveal.className = 'screen-reveal'; reveal.innerHTML = '<span>Cançó en joc</span><b>Endevina-la!</b>'; } else { reveal.className = 'screen-reveal'; reveal.innerHTML = karaoke ? '<span>Karaoke</span><b>Escaneja el QR i demana la teva cançó!</b>' : '<span>Partida iniciada</span><b>Preparats?</b>'; } };
  const tvControls = tv ? mountTvControls(id, { 'X-TV-Session': tv.sessionId, 'X-TV-Secret': tv.secret }) : hasOrganizerSession() ? mountTvControls(id, {}, { syncOnly: true }) : null;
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
  pollTimer = setInterval(async () => { try { await refresh(); } catch {} }, 1200);
}

// Vincula una Smart TV a la partida: l'organitzador escriu el codi que mostra /smarttv.
function pairTvDialog(id) {
  if (document.querySelector('#tv-pair-dialog')) return;
  const overlay = document.createElement('div');
  overlay.className = 'scan-overlay'; overlay.id = 'tv-pair-dialog';
  overlay.innerHTML = '<div class="scan-box tv-pair-dialog" role="dialog" aria-modal="true" aria-label="Vincular TV"><h2>Vincular TV</h2><p class="scan-status">Obre <b>/smarttv</b> a la TV i escriu aquí el codi que hi surt.</p><input id="tv-pair-input" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="6" placeholder="Codi de la TV" aria-label="Codi de la TV" /><p class="scan-status" id="tv-pair-msg" role="status"></p><div class="wizard-actions"><button class="button secondary" id="tv-pair-close" type="button">Tanca</button><button class="button primary" id="tv-pair-go" type="button">Vincula</button></div></div>';
  document.body.appendChild(overlay);
  const input = overlay.querySelector('#tv-pair-input'); const message = overlay.querySelector('#tv-pair-msg'); const go = overlay.querySelector('#tv-pair-go');
  const close = () => overlay.remove();
  overlay.querySelector('#tv-pair-close').addEventListener('click', close);
  overlay.addEventListener('click', event => { if (event.target === overlay) close(); });
  const submit = async () => {
    const code = input.value.trim().toUpperCase();
    if (!code) { message.textContent = 'Escriu el codi que mostra la TV.'; return; }
    go.disabled = true; message.textContent = 'Vinculant…';
    try { await api(`/api/games/${encodeURIComponent(id)}/tv/pair`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) }); message.textContent = 'TV vinculada. Ja pots controlar la partida amb el comandament.'; input.disabled = true; go.hidden = true; overlay.querySelector('#tv-pair-close').textContent = 'Fet'; }
    catch (error) { message.textContent = error.message; go.disabled = false; input.focus(); input.select(); }
  };
  go.addEventListener('click', submit);
  input.addEventListener('keydown', event => { if (event.key === 'Enter') submit(); if (event.key === 'Escape') close(); });
  input.focus();
}

// Barra de controls de la TV: pensada per al comandament (fletxes + OK), s'amaga sola per no tapar la lletra.
// `syncOnly`: només l'ajust de la sincronització de la lletra (pantalla TV oberta per l'organitzador, sense token de TV).
function mountTvControls(id, headers, { syncOnly = false } = {}) {
  const bar = document.createElement('div');
  bar.className = 'tv-controls';
  bar.setAttribute('role', 'toolbar');
  bar.setAttribute('aria-label', 'Controls de la partida');
  const actions = syncOnly ? '' : '<button type="button" class="tv-control" id="tv-start" hidden>Comença la partida</button><button type="button" class="tv-control" id="tv-play" hidden>Reprodueix</button><button type="button" class="tv-control" id="tv-toggle">Pausa</button><button type="button" class="tv-control" id="tv-reveal">Revela</button><button type="button" class="tv-control" id="tv-draw">Nova cançó</button>';
  bar.innerHTML = `<div class="tv-controls-msg" id="tv-controls-msg" role="status"></div><div class="tv-controls-row">${actions}<div class="tv-controls-sync" id="tv-sync" hidden><span class="tv-sync-label">Lletra</span><button type="button" class="tv-control tv-control-sm" id="tv-earlier">− 0,5 s</button><b class="tv-sync-offset" id="tv-offset">0,0 s</b><button type="button" class="tv-control tv-control-sm" id="tv-later">+ 0,5 s</button></div></div>`;
  document.body.appendChild(bar);
  const get = selector => bar.querySelector(selector);
  const start = get('#tv-start'); const play = get('#tv-play'); const toggle = get('#tv-toggle'); const reveal = get('#tv-reveal'); const draw = get('#tv-draw'); const message = get('#tv-controls-msg');
  const sync = get('#tv-sync'); const earlier = get('#tv-earlier'); const later = get('#tv-later'); const offsetLabel = get('#tv-offset');
  const buttons = [start, play, toggle, reveal, draw, earlier, later].filter(Boolean);
  const visibleButtons = () => buttons.filter(button => !button.closest('[hidden]'));
  let current = null; let busy = false; let hideTimer = null; let lastFocus = 0; let lyricsSynced = false; let karaokeFocused = false;
  const hide = () => { bar.classList.add('is-hidden'); if (buttons.includes(document.activeElement)) document.activeElement.blur(); };
  const show = () => { bar.classList.remove('is-hidden'); clearTimeout(hideTimer); hideTimer = setTimeout(hide, 7000); };
  const setOff = (button, off) => { if (!button) return; button.classList.toggle('is-off', off); button.setAttribute('aria-disabled', off ? 'true' : 'false'); };
  const formatOffset = ms => `${((ms || 0) / 1000).toFixed(1).replace('.', ',')} s`;
  const update = data => {
    current = data;
    const started = data.status === 'playing' && data.drawn.length > 0;
    if (toggle) {
      toggle.textContent = data.paused ? 'Reprèn' : 'Pausa';
      draw.textContent = busy === 'draw' ? 'Reproduint…' : 'Nova cançó';
      setOff(toggle, !started); setOff(reveal, !started || data.revealed); setOff(draw, data.status !== 'playing' || data.drawn.length >= data.maxSongs);
      // Karaoke: «Reprodueix» (primera petició de la cua) en lloc de Revela i Nova cançó. Amb la cua buida el servidor respon amb un missatge.
      const karaoke = data.gameType === 'karaoke';
      if (start) start.hidden = karaoke || data.gameType === 'discovery' || data.status !== 'lobby';
      setOff(start, data.status !== 'lobby');
      play.hidden = !karaoke; reveal.hidden = karaoke; draw.hidden = karaoke;
      if (karaoke) { play.textContent = busy === 'play' ? 'Reproduint…' : 'Reprodueix'; setOff(play, data.status !== 'playing'); }
      // Amb el comandament, OK ha de fer sonar la cua: el focus inicial és «Reprodueix», no «Pausa».
      if (karaoke && !karaokeFocused) { karaokeFocused = true; lastFocus = 0; if (!bar.classList.contains('is-hidden') && (buttons.includes(document.activeElement) || document.activeElement === document.body)) play.focus(); }
    }
    // Només té sentit ajustar la sincronització si la lletra de la cançó té temps (la de text pla no en té).
    const lyricsOn = data.status === 'playing' && data.config?.lyrics !== 'off' && lyricsSynced;
    sync.hidden = !lyricsOn;
    if (lyricsOn) offsetLabel.textContent = formatOffset(data.playback?.offsetMs);
    if (syncOnly) bar.classList.toggle('is-empty', !lyricsOn);
  };
  const say = text => { message.textContent = text; if (text) show(); };
  const run = async (name, request, apply) => {
    if (busy || !current) return;
    busy = name; bar.classList.add('is-busy'); say(''); update(current);
    try { apply(await request()); }
    catch (error) { say(error.message); }
    finally { busy = false; bar.classList.remove('is-busy'); if (current) update(current); }
  };
  const post = (path, payload) => api(`/api/games/${id}/${path}`, { method: 'POST', headers: { ...headers, ...(payload ? { 'Content-Type': 'application/json' } : {}) }, ...(payload ? { body: JSON.stringify(payload) } : {}) });
  const nudge = deltaMs => run('sync', () => post('lyrics/offset', { deltaMs }), result => { current = { ...current, playback: { ...(current.playback || {}), offsetMs: result.offsetMs } }; });
  const activate = button => {
    if (button.classList.contains('is-off')) return;
    if (button === toggle) run('toggle', () => post(current?.paused ? 'resume' : 'pause'), update);
    else if (button === start) run('start', () => post('start'), update);
    else if (button === play) run('play', () => post('karaoke/play'), update);
    else if (button === reveal) run('reveal', () => post('reveal'), update);
    else if (button === draw) run('draw', () => post('draw'), update);
    else if (button === earlier) nudge(-500);
    else if (button === later) nudge(500);
  };
  buttons.forEach(button => button.addEventListener('click', () => { show(); activate(button); }));
  document.addEventListener('pointermove', () => { if (!bar.classList.contains('is-empty')) show(); });
  document.addEventListener('keydown', event => {
    if (bar.classList.contains('is-empty')) return;
    const wasHidden = bar.classList.contains('is-hidden');
    show();
    const list = visibleButtons(); if (!list.length) return;
    if (wasHidden) { event.preventDefault(); list[Math.min(lastFocus, list.length - 1)].focus(); return; }
    const index = list.indexOf(document.activeElement);
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      const next = index < 0 ? Math.min(lastFocus, list.length - 1) : (index + (event.key === 'ArrowRight' ? 1 : list.length - 1)) % list.length;
      lastFocus = next; list[next].focus();
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') event.preventDefault();
  });
  if (syncOnly) bar.classList.add('is-empty'); // fins que arribin dades i hi hagi lletra
  show(); visibleButtons()[0]?.focus();
  return { update, setLyricsSynced: value => { lyricsSynced = Boolean(value); if (current) update(current); } };
}

// Entrada /smarttv: la TV mostra un codi, l'organitzador el vincula des del panell i la TV passa a mostrar la partida amb controls.
async function smartTvView() {
  const storageKey = 'bingo-tv-session';
  // Pestanya llençada des del panell: sessió pròpia a sessionStorage, sense tocar la vinculació d'una altra TV.
  const autopair = new URLSearchParams(location.search).get('autopair') === '1' && Boolean(window.opener);
  const store = autopair ? sessionStorage : localStorage;
  const stored = () => { try { return JSON.parse(store.getItem(storageKey) || 'null'); } catch { return null; } };
  const forget = () => store.removeItem(storageKey);
  let sentCode = '';
  const readStatus = async tv => { try { return await api(`/api/tv/sessions/${encodeURIComponent(tv.sessionId)}`, { headers: { 'X-TV-Secret': tv.secret } }); } catch { return null; } };
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const paint = (code, text = '') => {
    if (!document.querySelector('#tv-code')) app.innerHTML = '<main class="tv-pair"><section class="tv-pair-card"><div class="eyebrow">Bingo Musical · Pantalla de TV</div><h1>Vincula aquesta pantalla</h1><div class="tv-pair-code" id="tv-code" aria-live="polite"></div><p class="tv-pair-help">Escriu aquest codi a «Vincular TV» al panell de control de la partida.</p><p class="tv-pair-status" id="tv-status" role="status"></p></section></main>';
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
    if (status.status === 'paired') break;
    paint(status.code);
    if (autopair && status.code !== sentCode) { sentCode = status.code; window.opener.postMessage({ type: 'tv-pair-code', code: status.code }, location.origin); }
    await wait(2000);
    const next = await readStatus(tv);
    if (next) status = next;
  }
  // Vinculada: si la partida es tanca o la sessió es revoca, es torna a mostrar un codi nou.
  const watch = setInterval(async () => { const next = await readStatus(tv); if (next && next.status !== 'paired') { clearInterval(watch); forget(); location.reload(); } }, 3000);
  try { await screenView(status.gameId, tv); }
  catch { app.innerHTML = '<main class="tv-pair"><section class="tv-pair-card"><h1>No s’ha pogut obrir la partida</h1><p class="tv-pair-help">Reintentant…</p></section></main>'; setTimeout(() => location.reload(), 3000); }
}

function roomFromQr(text) {
  try { const url = new URL(String(text).trim(), location.origin); const code = (url.searchParams.get('room') || '').trim().toUpperCase(); return url.origin === location.origin && code ? code : null; } catch { return null; }
}

async function scanRoomQr(onCode) {
  const overlay = document.createElement('div');
  overlay.className = 'scan-overlay';
  overlay.innerHTML = '<div class="scan-box"><video playsinline muted></video><p class="scan-status" role="status">Apunta la càmera al QR de la pantalla.</p><button class="button secondary" type="button" id="scan-cancel">Tanca</button></div>';
  document.body.appendChild(overlay);
  const status = overlay.querySelector('.scan-status');
  const video = overlay.querySelector('video');
  let stream = null; let stopped = false;
  const stop = () => { stopped = true; stream?.getTracks().forEach(track => track.stop()); overlay.remove(); };
  overlay.querySelector('#scan-cancel').addEventListener('click', stop);
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) { status.textContent = 'La càmera no està disponible en aquesta connexió. Escriu el codi de sala a mà.'; return; }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    await loadScript('/vendor/jsQR.js');
  } catch (error) { status.textContent = error.name === 'NotAllowedError' ? 'Has denegat l’accés a la càmera. Escriu el codi de sala a mà.' : 'No s’ha pogut obrir la càmera. Escriu el codi de sala a mà.'; stream?.getTracks().forEach(track => track.stop()); return; }
  if (stopped) { stream.getTracks().forEach(track => track.stop()); return; }
  video.srcObject = stream;
  await video.play().catch(() => {});
  const canvas = document.createElement('canvas'); const context = canvas.getContext('2d', { willReadFrequently: true });
  const tick = () => {
    if (stopped) return;
    if (video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth) {
      canvas.width = video.videoWidth; canvas.height = video.videoHeight;
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const frame = context.getImageData(0, 0, canvas.width, canvas.height);
      const result = window.jsQR(frame.data, frame.width, frame.height, { inversionAttempts: 'dontInvert' });
      if (result?.data) {
        const code = roomFromQr(result.data);
        if (code) { stop(); onCode(code); return; }
        let other = ''; try { const u = new URL(String(result.data).trim()); if (u.searchParams.get('room') && u.origin !== location.origin) other = u.origin; } catch {}
        status.textContent = other ? `Aquest QR és d’una altra instància del servidor de Bingo Musical (${other}). Obre el player des d’aquella adreça.` : 'Aquest QR no és d’una sala de Bingo Musical. Prova’n un altre.';
      }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

async function mobileView(id = '', playerName = '') {
  const savedPlayer = id && sessionStorage.getItem(`bingo-player-${id}`);
  if (id && savedPlayer) {
    try {
      const game = await api(`/api/games/${id}?view=player`);
      if (game.status === 'finished') return renderFinished();
      if (game.players.some(p => p.id === savedPlayer)) {
        const joined = await api(`/api/games/${id}/join`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({playerId:savedPlayer, joinToken:sessionStorage.getItem(`bingo-token-${id}`)})});
        sessionStorage.setItem(`bingo-token-${id}`, joined.joinToken); state.player = joined.player; state.card = joined.card; state.game = joined.game;
        if (joined.game.gameType === 'karaoke') return karaokePlayerView(id);
        if (joined.card) renderCard(id); else renderWaiting(id);
        return;
      }
    } catch { sessionStorage.removeItem(`bingo-player-${id}`); sessionStorage.removeItem(`bingo-token-${id}`); }
  }
  app.innerHTML = `<main class="mobile-page mobile-join-page" data-game-state="join"><div class="join-progress" aria-label="Passos per entrar"><span class="is-current">1 Sala</span><span>2 Dins</span></div>${brand()}<div class="eyebrow join-kicker">Bingo Musical Player</div><h1 class="mobile-title">Entra a la<br><span>sala.</span></h1><p class="join-lead">Escaneja el QR de la pantalla o escriu el codi que t’ha donat l’organitzador.</p><form id="join-form" class="join-form"><label for="room-code">1 · Codi de sala</label><div class="room-field"><input id="room-code" name="room" maxlength="12" autocomplete="off" autocapitalize="characters" placeholder="Ex. A1B2C3" value="${esc(String(id).toUpperCase())}" required /><button class="button secondary" type="button" id="scan-qr">Escaneja QR</button></div><label for="player-name">Nom del jugador</label><input id="player-name" name="name" maxlength="32" autocomplete="name" placeholder="Ex. Laia" value="${esc(playerName)}" required autofocus /><button class="button primary" type="submit">Entrar a la sala</button><p id="join-status" class="live-message" role="status" aria-live="polite"></p></form><div id="mobile-error" role="alert" aria-live="assertive"></div></main>`;
  const checkRoom = async code => { const error = document.querySelector('#mobile-error'); error.innerHTML = ''; if (!code) return; try { await api(`/api/games/${encodeURIComponent(code)}?view=player`); liveMessage('#join-status', 'Sala trobada. Ara escriu el teu nom.', 'success'); } catch (failure) { error.innerHTML = `<div class="notice notice-error">${esc(failure.message)}</div>`; liveMessage('#join-status', 'Revisa el codi de sala.'); } };
  checkRoom(String(id).trim().toUpperCase());
  document.querySelector('#scan-qr').addEventListener('click', () => scanRoomQr(async code => { if (await songListView(code)) return; document.querySelector('#room-code').value = code; checkRoom(code); document.querySelector('#player-name').focus(); }));
  document.querySelector('#join-form').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget; const button = form.querySelector('button[type="submit"]'); const roomCode = form.room.value.trim().toUpperCase(); const name = form.name.value.trim();
    setButtonFeedback(button, 'pending', 'Entrant…'); document.querySelector('#mobile-error').innerHTML = ''; liveMessage('#join-status', 'Connectant amb la sala…');
    try {
      const joined = await api(`/api/games/${encodeURIComponent(roomCode)}/join`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({name})});
      sessionStorage.setItem(`bingo-player-${roomCode}`, joined.player.id); sessionStorage.setItem(`bingo-token-${roomCode}`, joined.joinToken); state.player = joined.player; state.card = joined.card; state.game = joined.game;
      if (joined.game.gameType === 'karaoke') return karaokePlayerView(roomCode);
      if (joined.card) renderCard(roomCode); else renderWaiting(roomCode);
    } catch (error) { if (/finalitzada/i.test(error.message)) return renderFinished(); setButtonFeedback(button, 'error', 'Torna-ho a provar'); document.querySelector('#mobile-error').innerHTML = `<div class="notice notice-error">${esc(error.message)}</div>`; liveMessage('#join-status', 'No s’ha pogut entrar a la sala.'); }
  });
}

function renderFinished(mode = 'player') {
  if (pollTimer) clearInterval(pollTimer);
  app.innerHTML = mode === 'screen'
    ? '<main class="screen-page"><section class="finished-box"><div class="eyebrow">Bingo Musical</div><h1>Partida finalitzada</h1><p>Gràcies per jugar!</p></section></main>'
    : `<main class="mobile-page"><section class="finished-box">${brand()}<h1 class="mobile-title">Partida<br><span>finalitzada.</span></h1><p>Gràcies per jugar! L’organitzador ha tancat la sala.</p></section></main>`;
}

// Pantalla de llista del player: llista de cançons de només lectura. Només fa polling mentre està visible (start/stop).
function createSongPanel(id) {
  const el = document.createElement('div'); el.className = 'song-panel';
  el.innerHTML = '<div class="song-body"></div>';
  const body = el.querySelector('.song-body');
  let timer = null; let key = null; let request = 0; let painted = '';
  const paint = html => { html = `<h1 class="mobile-title">Llista de <span>cançons.</span></h1>${html}`; if (html === painted) return; painted = html; body.innerHTML = html; };
  const refresh = async () => {
    const mine = ++request;
    try {
      const game = await api(`/api/games/${encodeURIComponent(id)}?view=player`);
      const next = `${game.status}:${game.drawn.length}:${game.revealed}`;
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
async function songListView(id) {
  let game;
  try { game = await api(`/api/games/${encodeURIComponent(id)}?view=player`); } catch { return false; }
  if (game.gameType !== 'discovery') return false;
  document.title = 'Cançons · Bingo Musical';
  if (pollTimer) clearInterval(pollTimer);
  const panel = createSongPanel(id);
  app.innerHTML = `<main class="mobile-page"><section class="panel">${brand()}</section></main>`;
  app.querySelector('.panel').appendChild(panel.el);
  panel.start();
  return true;
}

async function playerHome() { await mobileView(room || '', ''); }

function renderWaiting(id) {
  app.innerHTML = `<main class="mobile-page mobile-waiting" data-game-state="lobby"><div class="brand"><span class="brand-mark">♫</span><span>Bingo <em>Musical</em></span></div><div class="waiting-mark" aria-hidden="true">✓</div><div class="eyebrow">Sala ${esc(id)} · Entrada confirmada</div><h1 class="mobile-title"><span>${esc(state.player.name)}</span>, ets dins.</h1><p class="waiting-copy">La teva entrada està confirmada. Mantén aquesta pantalla oberta i espera que l’organitzador faci sonar la primera cançó.</p><div class="waiting-state" role="status" aria-live="polite"><span class="player-dot connected"></span>Connectat · Esperant l’inici</div><div class="waiting-loader" aria-hidden="true"><i></i><i></i><i></i></div></main>`;
  const joinToken = sessionStorage.getItem(`bingo-token-${id}`);
  pollTimer = setInterval(async () => { try { const next = await api(`/api/games/${id}?view=player`); state.game = next; if (next.status === 'finished') return renderFinished(); await api(`/api/games/${id}/heartbeat`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({playerId:state.player.id, joinToken})}); if (next.status === 'playing') { const joined = await api(`/api/games/${id}/join`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({playerId:state.player.id, joinToken})}); state.player = joined.player; state.card = joined.card; state.game = joined.game; clearInterval(pollTimer); renderCard(id); } } catch {} }, 500);
}

function renderHitsterPlayer(id) {
  const joinToken = sessionStorage.getItem(`bingo-token-${id}`);
  let paintedRound = null;
  const labels = { green: 'Verd', pink: 'Rosa', purple: 'Morat', yellow: 'Groc', blue: 'Blau' };
  const hasHitsterLine = cells => {
    const marked = new Set(cells.filter(cell => cell.marked && !cell.empty).map(cell => `${cell.row}:${cell.column}`));
    const lines = [
      [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]], [[1, 0], [1, 1], [1, 2], [1, 3], [1, 4]],
      [[2, 0], [2, 1], [2, 2], [2, 3], [2, 4]], [[3, 0], [3, 1], [3, 2], [3, 3], [3, 4]],
      [[4, 0], [4, 1], [4, 2], [4, 3], [4, 4]], [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]],
      [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1]], [[0, 2], [1, 2], [2, 2], [3, 2], [4, 2]],
      [[0, 3], [1, 3], [2, 3], [3, 3], [4, 3]], [[0, 4], [1, 4], [2, 4], [3, 4], [4, 4]],
      [[0, 0], [1, 1], [2, 2], [3, 3], [4, 4]], [[0, 4], [1, 3], [2, 2], [3, 1], [4, 0]]
    ];
    return lines.some(line => line.every(([row, column]) => marked.has(`${row}:${column}`)));
  };
  const paint = () => {
    const round = state.game.hitster?.round;
    const currentKey = `${round?.id || 'none'}:${round?.status || ''}:${round?.validationConfirmedAt || ''}:${round?.myAnswer?.status || ''}:${round?.myAnswer?.validatedCorrect ?? ''}`;
    if (currentKey === paintedRound && document.querySelector('#hitster-player-countdown')) {
      const current = document.querySelector('#hitster-player-countdown');
      if (round?.status === 'answering') current.textContent = `${Math.max(0, Math.ceil((round.deadlineAt - Date.now()) / 1000))} s`;
      return;
    }
    paintedRound = currentKey;
    const controls = !round ? '<p class="notice">Espera que l’organitzador iniciï una pregunta.</p>' : round.status === 'answering' && !round.myAnswer ? (() => {
      const question = round.question || {};
      if (question.type === 'media_type') return '<div class="hitster-options"><label><input type="radio" name="hitster-answer" value="movie"> Pel·lícula</label><label><input type="radio" name="hitster-answer" value="series"> Sèrie</label></div>';
      if (question.type === 'artist_type') return '<div class="hitster-options"><label><input type="radio" name="hitster-answer" value="artista"> Persona sola</label><label><input type="radio" name="hitster-answer" value="grupo"> Grup</label></div>';
      if (question.type === 'before_after_2000') return '<div class="hitster-options"><label><input type="radio" name="hitster-answer" value="before"> Abans de 2000</label><label><input type="radio" name="hitster-answer" value="after"> Després de 2000</label></div>';
      if (question.type === 'decade') return `<select id="hitster-answer" class="hitster-answer-input hitster-full-control"><option value="">Tria una dècada</option>${(question.options || []).map(decade => `<option value="${decade}">${decade}</option>`).join('')}</select>`;
      const inputAttrs = question.type === 'release_year' ? 'type="text" inputmode="numeric" pattern="[0-9]{4}" maxlength="4"' : question.type === 'release_year_margin' ? 'type="text" inputmode="numeric" pattern="[0-9]+" maxlength="4"' : 'type="text"';
      const placeholder = question.type === 'director' ? 'Nom del director' : question.type === 'actor' ? "Nom d'un actor" : question.type === 'actor_character' ? 'Actor o personatge' : question.type === 'release_year' || question.type === 'year' ? 'AAAA' : 'Títol';
      return `<input id="hitster-answer" class="hitster-answer-input hitster-full-control" ${inputAttrs} placeholder="${placeholder}" />`;
    })() + '<button class="button primary hitster-submit" id="hitster-submit" type="button">Enviar resposta</button>' : `<p class="notice">Resposta enviada: <strong>${esc(String(round.myAnswer?.validationStatus || round.myAnswer?.status || 'pendent'))}</strong>${round.validationConfirmedAt ? ' · Ronda validada' : ''}</p>`;
    const cells = state.card?.cells || [];
    const canMark = state.game.status === 'playing';
    app.innerHTML = `<main class="mobile-page card-page hitster-player-page"><div class="brand">${brand()}</div><div class="eyebrow">Hitster BSO · Sala ${esc(id)}</div><section class="card-sheet hitster-card-sheet"><div class="bingo-grid" id="hitster-player-grid">${cells.map(cell => `<button type="button" class="cell hitster-cell ${cell.color} ${cell.marked ? 'marked' : ''}" data-hitster-cell="${esc(cell.id)}" aria-label="Casella ${esc(labels[cell.color])}" aria-pressed="${cell.marked ? 'true' : 'false'}" ${!canMark ? 'disabled' : ''}></button>`).join('')}<span class="hitster-countdown-overlay" id="hitster-player-countdown">${round?.status === 'answering' ? `${Math.max(0, Math.ceil((round.deadlineAt - Date.now()) / 1000))} s` : round ? 'Temps acabat' : ''}</span></div></section><section class="panel hitster-round-panel"><div class="hitster-color-badge ${round?.color || ''}">${round ? esc(labels[round.color] || round.color) : 'Preparats?'}</div><h2>${esc(round?.question?.text || 'Espera la següent pregunta')}</h2>${controls}</section><p id="hitster-player-status" class="form-hint"></p></main>`;
    const submit = document.querySelector('#hitster-submit');
    submit?.addEventListener('click', async () => { const selected = document.querySelector('input[name="hitster-answer"]:checked')?.value || document.querySelector('#hitster-answer')?.value; if (!selected) return; submit.disabled = true; try { const result = await api(`/api/games/${id}/hitster/answer`, json({ playerId: state.player.id, joinToken, value: selected })); state.game = result.game; paintedRound = null; paint(); } catch (error) { submit.disabled = false; document.querySelector('#hitster-player-status').textContent = error.message; } });
    document.querySelectorAll('[data-hitster-cell]').forEach(cell => cell.addEventListener('click', () => {
      const local = state.card.cells.find(item => item.id === cell.dataset.hitsterCell);
      if (!local || local.empty) return;
      local.marked = !local.marked;
      cell.classList.toggle('marked', local.marked);
      cell.setAttribute('aria-pressed', local.marked ? 'true' : 'false');
      if (local.marked && hasHitsterLine(state.card.cells)) document.querySelector('#hitster-player-status').textContent = 'Has completat una línia!';
    }));
  };
  paint();
  pollTimer = setInterval(async () => { try { const next = await api(`/api/games/${id}?view=player&playerId=${encodeURIComponent(state.player.id)}`); if (next.status === 'finished') return renderFinished(); state.game = next; paint(); await api(`/api/games/${id}/heartbeat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ playerId: state.player.id, joinToken }) }); } catch {} }, 1000);
}

function renderCard(id) {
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
  pollTimer = setInterval(async () => { try { state.game = await api(`/api/games/${id}?view=player`); if (state.game.status === 'finished') return renderFinished(); await api(`/api/games/${id}/heartbeat`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({playerId:state.player.id, joinToken})}); } catch {} }, 1500);
}

const pendingLoginFlow = isAdminEntry && authLoadingEnabled && (sessionStorage.getItem('pending-login-flow') === '1' || /(?:^|&)access_token=/.test(location.hash.replace(/^#/, '')));
(async function start() {
  try {
    if (pendingLoginFlow) showLoading(location.hash ? 'Validant la sessió...' : 'Carregant la sessió...');
    if (pollTimer) clearInterval(pollTimer);
    setupPwa();
    await restoreOAuthSession();
    if (isSmartTvEntry) await smartTvView();
    else if (isPlayerEntry) { if (room && await songListView(room)) return; if (room) await mobileView(room); else await playerHome(); }
    else if (isAdminPc && pathname === '/settings') await settingsView();
    else if (isAdminPc && pathname === '/settings/music') await settingsMusicView();
    else if (params.get('screen')) await screenView(params.get('screen'));
    else if (params.get('admin') || params.get('host')) await hostView(params.get('admin') || params.get('host'));
    else if (params.get('setup')) await wizardView(params.get('setup'));
    else if (params.get('new')) await wizardView();
    else await home();
  } catch (error) {
    sessionStorage.removeItem('pending-login-flow');
    app.innerHTML = `<main><div class="panel"><h2>No s’ha pogut obrir la partida</h2><p class="sub">${esc(error.message)}</p><a class="button primary" href="${homeUrl}" style="display:inline-block;text-decoration:none">Tornar a l’inici</a></div></main>`;
  } finally {
    if (pendingLoginFlow) { sessionStorage.removeItem('pending-login-flow'); hideLoading(); }
  }
})();
