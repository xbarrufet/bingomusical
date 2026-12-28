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
const screenUrl = id => `/?screen=${encodeURIComponent(id)}`;
const openTvScreen = (id = '') => window.open(id ? screenUrl(id) : '', 'bingo-tv-screen', 'popup=yes,width=1440,height=900,left=40,top=40');
const scriptLoads = new Map();
const loadScript = src => { if (!scriptLoads.has(src)) scriptLoads.set(src, new Promise((resolve, reject) => { const script = document.createElement('script'); script.src = src; script.onload = resolve; script.onerror = () => { scriptLoads.delete(src); reject(new Error('No s’ha pogut carregar el component necessari')); }; document.head.appendChild(script); })); return scriptLoads.get(src); };
let pollTimer;
let state = { game: null, player: null, card: null };

const showLoading = (text = 'Carregant...') => { let overlay = document.querySelector('#loading-overlay'); if (!overlay) { overlay = document.createElement('div'); overlay.id = 'loading-overlay'; overlay.className = 'loading-overlay'; overlay.setAttribute('role', 'status'); overlay.setAttribute('aria-live', 'polite'); overlay.innerHTML = '<div class="loading-box"><i class="loading-spinner" aria-hidden="true"></i><span class="loading-text"></span></div>'; document.body.appendChild(overlay); } overlay.querySelector('.loading-text').textContent = text; };
const hideLoading = () => document.querySelector('#loading-overlay')?.remove();
const esc = value => String(value).replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#039;','"':'&quot;'}[c]));
const api = async (url, options = {}) => { const headers = new Headers(options.headers || {}); const token = isAdminEntry ? adminAuthToken() : null; if (token && !headers.has('Authorization')) headers.set('Authorization', `Bearer ${token}`); const response = await fetch(url, { ...options, headers }); const raw = await response.text(); let data = {}; try { data = raw ? JSON.parse(raw) : {}; } catch { if (!response.ok) throw new Error(raw || `Error HTTP ${response.status}`); throw new Error('Resposta invàlida del servidor'); } if (!response.ok) throw new Error(data.error || raw || 'Hi ha hagut un error'); return data; };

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


async function wizardView(existingId = '') {
  document.title = 'Nova partida · Bingo Musical';
  const json = body => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const steps = ['Joc i configuració', 'Llista de Spotify', 'Inici del joc'];
  const wizard = { step: existingId ? 3 : 1, gameType: 'bingo', config: { rows: '', columns: '', numbersPerRow: '', lyrics: 'after-reveal', lyricsOn: true }, playlist: null, gameId: existingId, game: null };
  let catalog = null; let playlists = []; let starting = false; let creating = false;
  const gameDef = () => catalog?.games.find(item => item.id === wizard.gameType);
  const isDiscovery = () => gameDef()?.usesPlayers === false;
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
      wizard.config = { rows: String(defaults.rows), columns: String(defaults.columns), numbersPerRow: String(defaults.numbersPerRow), lyrics: !defaults.lyrics || defaults.lyrics === 'off' ? 'after-reveal' : defaults.lyrics, lyricsOn: defaults.lyrics !== 'off' };
    }
  } finally { hideLoading(); }

  const limits = catalog?.limits.bingo; const gameDefinition = () => catalog?.games.find(item => item.id === wizard.gameType);
  const songLimits = () => gameDefinition()?.playlistLimits || null;
  let playlistsFor = null;
  const ensurePlaylists = async () => {
    if (playlistsFor === wizard.gameType) return;
    showLoading('Carregant les playlists...');
    try { playlists = await api(`/api/spotify/playlists?gameType=${encodeURIComponent(wizard.gameType)}&limits=off`); } catch { playlists = []; } finally { hideLoading(); }
    playlistsFor = wizard.gameType;
  };
  const parse = value => /^\s*\d+\s*$/.test(String(value)) ? Number.parseInt(value, 10) : NaN;
  const numericConfig = () => ({ rows: parse(wizard.config.rows), columns: parse(wizard.config.columns), numbersPerRow: parse(wizard.config.numbersPerRow) });
  const configErrors = () => {
    if (isDiscovery()) return {};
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
  const frame = (title, content) => { app.innerHTML = `<main class="setup-page wizard-page"><div class="setup-head"><h1>${esc(title)}</h1>${wizard.step === 3 ? `<div class="host-actions">${isAdminPc ? '<button class="button secondary" id="open-screen" type="button">Obrir pantalla</button>' : ''}<button class="button secondary" id="pair-tv" type="button">Vincular TV</button></div>` : ''}</div>${stepper()}${content}</main>`; };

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
    frame('Nova partida', `<section class="panel wizard-panel"><div class="eyebrow">Pas 1</div><h2>Quin joc vols jugar?</h2><div class="wizard-games">${catalog.games.map(item => `<button type="button" class="wizard-game ${item.id === wizard.gameType ? 'selected' : ''}" data-game="${esc(item.id)}" ${item.available ? '' : 'disabled aria-disabled="true"'}><strong>${esc(item.name)}</strong><small>${esc(item.description)}</small>${item.available ? '' : '<span class="wizard-badge">Aviat</span>'}</button>`).join('')}</div><div id="bingo-config" ${isDiscovery() ? 'hidden' : ''}><h2 class="wizard-subtitle">Configuració del Bingo</h2><div class="wizard-fields">${[['rows', 'Files'], ['columns', 'Columnes'], ['numbersPerRow', 'Caselles amb cançó per fila']].map(([key, label]) => `<label class="wizard-field"><span>${label}</span><input type="number" inputmode="numeric" min="1" step="1" id="cfg-${key}" data-config="${key}" value="${esc(wizard.config[key])}" /><small class="wizard-error" id="err-${key}" role="alert"></small></label>`).join('')}</div></div><h2 class="wizard-subtitle">Lletra a la pantalla</h2><div class="wizard-fields wizard-fields-single"><label class="wizard-check"><input type="checkbox" id="cfg-lyrics-on" ${wizard.config.lyricsOn ? 'checked' : ''} /><span>Mostrar lletra</span></label><label class="wizard-field" id="lyrics-timing" ${wizard.config.lyricsOn ? '' : 'hidden'}><span>Quan es mostra la lletra de la cançó?</span><select id="cfg-lyrics" data-lyrics>${lyricsModes.filter(([value]) => value !== 'off').map(([value, label]) => `<option value="${value}" ${value === wizard.config.lyrics ? 'selected' : ''}>${label}</option>`).join('')}</select><small class="wizard-hint">Les lletres es descarreguen d’LRCLIB abans de començar.</small></label></div><div id="bingo-preview" ${isDiscovery() ? 'hidden' : ''}><p class="form-hint" id="wizard-summary"></p><div id="wizard-preview-slot"></div></div><div class="wizard-actions"><a class="button secondary" href="${homeUrl}">Cancel·la</a><button class="button primary" id="wizard-next" type="button">Següent</button></div></section>`);
    const refresh = () => {
      const errors = configErrors();
      for (const key of ['rows', 'columns', 'numbersPerRow']) { const input = document.querySelector(`#cfg-${key}`); input.classList.toggle('is-invalid', Boolean(errors[key])); document.querySelector(`#err-${key}`).textContent = errors[key] || ''; }
      const { rows, numbersPerRow } = numericConfig();
      if (isDiscovery()) { document.querySelector('#wizard-next').disabled = false; return; }
      document.querySelector('#wizard-summary').textContent = Object.keys(errors).length ? '' : `${rows * numbersPerRow} cançons per cartró (${numbersPerRow} per fila).`;
      document.querySelector('#wizard-preview-slot').innerHTML = Object.keys(errors).length ? '' : previewHtml();
      document.querySelector('#wizard-next').disabled = Object.keys(errors).length > 0;
    };
    document.querySelectorAll('.wizard-game:not([disabled])').forEach(button => button.addEventListener('click', () => { wizard.gameType = button.dataset.game; document.querySelectorAll('.wizard-game').forEach(item => item.classList.toggle('selected', item === button)); const hidden = isDiscovery(); document.querySelector('#bingo-config').hidden = hidden; document.querySelector('#bingo-preview').hidden = hidden; refresh(); }));
    document.querySelectorAll('[data-config]').forEach(input => input.addEventListener('input', () => { wizard.config[input.dataset.config] = input.value; refresh(); }));
    document.querySelector('#cfg-lyrics').addEventListener('change', event => { wizard.config.lyrics = event.target.value; });
    document.querySelector('#cfg-lyrics-on').addEventListener('change', event => { wizard.config.lyricsOn = event.target.checked; document.querySelector('#lyrics-timing').hidden = !event.target.checked; });
    document.querySelector('#wizard-next').addEventListener('click', async () => { if (Object.keys(configErrors()).length) return; await ensurePlaylists(); wizard.step = 2; renderStep2(); });
    refresh();
  };

  const renderStep2 = () => {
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
      return `<span class="empty">${playlists.length ? 'Cap playlist coincideix amb la cerca o el filtre.' : 'No s’ha trobat cap playlist al teu compte de Spotify.'}</span>`;
    };
    const notice = () => range ? (wizard.filterLimits ? `Filtre actiu: només es mostren les playlists amb entre ${range.min} i ${range.max} cançons.` : `Filtre desactivat: es mostren totes les playlists, també les de fora de ${range.min}–${range.max} cançons.`) : 'Aquest joc no té límit de cançons: es mostren totes les teves playlists.';
    const sampleNote = () => range && wizard.playlist && Number(wizard.playlist.songCount) > range.max ? ` Aquesta playlist té ${wizard.playlist.songCount} cançons: se’n triaran ${range.max} a l’atzar.` : '';
    const list = listHtml();
    if (wizard.playlist && playlistIssue(wizard.playlist)) wizard.playlist = null;
    if (wizard.playlistDisplayFor !== wizard.gameType) { wizard.playlistDisplayFor = wizard.gameType; wizard.playlistDisplay = { show: false, onlyDiscovered: false, ...(catalog.games.find(item => item.id === wizard.gameType)?.playlistDisplay || {}) }; }
    frame('Nova partida', `<section class="panel wizard-panel"><div class="eyebrow">Pas 2</div><h2>Quina música sona?</h2><div class="playlist-tools"><input type="search" id="playlist-search" placeholder="Cerca una playlist..." value="${esc(wizard.search)}" autocomplete="off" />${range ? `<label class="wizard-check playlist-filter"><input type="checkbox" id="playlist-filter" ${wizard.filterLimits ? 'checked' : ''} /><span>Filtre ${range.min}–${range.max}</span></label>` : ''}</div><p class="form-hint" id="playlist-range">${esc(notice() + sampleNote())}</p><div class="setup-playlist-list" id="setup-playlists">${list}</div>${`<h2 class="wizard-subtitle">Mostrar la playlist</h2><div class="wizard-fields wizard-fields-single"><label class="wizard-check"><input type="checkbox" id="pd-show" ${wizard.playlistDisplay.show ? 'checked' : ''} /><span>Mostrar playlist</span></label><label class="wizard-check"><input type="checkbox" id="pd-only" ${wizard.playlistDisplay.onlyDiscovered ? 'checked' : ''} ${wizard.playlistDisplay.show ? '' : 'disabled'} /><span>Mostrar només cançons ja descobertes</span></label><small class="wizard-hint">${isDiscovery() ? 'Si es mostra, la pantalla de TV té un QR amb la llista de cançons.' : 'Si es mostra, els jugadors poden veure la llista de cançons des del cartró amb un botó a dalt a la dreta.'}</small></div>`}<p class="form-hint wizard-error" id="wizard-status" role="alert"></p><div class="wizard-actions"><button class="button secondary" id="wizard-back" type="button">Enrere</button><button class="button primary" id="wizard-create" type="button" ${wizard.playlist ? '' : 'disabled'}>${isDiscovery() ? 'Crea la partida' : 'Crea la sala'}</button></div></section>`);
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
      const tvWindow = isAdminPc ? openTvScreen() : null;
      showLoading(isDiscovery() ? 'Creant la partida...' : 'Creant la sala...');
      try {
        const selected = wizard.playlist;
        const game = await api('/api/games', json({ gameType: wizard.gameType, config: { ...(isDiscovery() ? {} : numericConfig()), lyrics: wizard.config.lyricsOn ? wizard.config.lyrics : 'off' }, playlistDisplay: wizard.playlistDisplay, playlistId: selected.id, playlistName: selected.name, playlistDescription: selected.description, spotifyUrl: selected.spotifyUrl, songCount: selected.songCount, players: [], cardFields: ['number', 'title', 'artist'] }));
        if (tvWindow && !tvWindow.closed) tvWindow.location.href = screenUrl(game.id);
        if (isDiscovery()) { if (tvWindow && !tvWindow.closed) tvWindow.location.href = screenUrl(game.id); location.href = adminUrl(`?admin=${encodeURIComponent(game.id)}`); return; }
        wizard.game = game; wizard.gameId = game.id; wizard.step = 3;
        history.replaceState(null, '', adminUrl(`?setup=${encodeURIComponent(game.id)}`));
        renderStep3();
      } catch (error) { tvWindow?.close(); status.textContent = error.message; button.disabled = false; } finally { creating = false; hideLoading(); }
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
      if (recap) recap.textContent = `Bingo · ${config.rows}×${config.columns} · ${config.numbersPerRow} cançons per fila · ${data.playlist?.name || 'Playlist de Spotify'} · lletra: ${(lyricsModes.find(([value]) => value === config.lyrics) || lyricsModes[0])[1].toLowerCase()}`;
      const players = document.querySelector('#setup-players');
      if (players) players.innerHTML = data.players.length ? data.players.map(player => `<div class="setup-player"><i></i><span>${esc(player.name)}</span></div>`).join('') : '<span class="empty">Encara no s’ha connectat ningú.</span>';
      const startButton = document.querySelector('#start-game'); const connected = data.players.filter(player => player.connected).length;
      if (startButton && !starting) { startButton.disabled = connected === 0; startButton.textContent = connected ? `Inici Partida · ${connected} ${connected === 1 ? 'jugador' : 'jugadors'}` : 'Inici Partida'; }
      const hint = document.querySelector('#setup-status');
      if (hint && !starting) { if (connected === 0) hint.textContent = 'Cal almenys un jugador connectat per començar.'; else if (hint.textContent === 'Cal almenys un jugador connectat per començar.') hint.textContent = ''; }
    };
    render(wizard.game);
    prefetchLyrics(id, wizard.game?.config?.lyrics);
    document.querySelector('#open-screen')?.addEventListener('click', () => openTvScreen(id));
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
  app.innerHTML = `<main><div class="game-head"><div><div class="eyebrow">Panell d’administració · <span class="room-code">${id}</span></div><h1 style="margin:10px 0 0;font-size:2.8rem;letter-spacing:-.06em">Controla la partida.</h1><p class="game-playlist">Playlist: <strong>${esc(game.playlist.name)}</strong> · ${game.playlist.songCount} temes</p></div><div class="host-actions"><button class="button secondary" id="spotify-login">${spotify.authenticated ? 'Reconnectar Spotify' : 'Connectar Spotify'}</button><button class="button secondary" id="sync-playlist">Sincronitzar playlist</button>${isAdminPc ? '<button class="button secondary" id="open-screen" type="button">Obrir pantalla</button>' : ''}<button class="button secondary" id="new-room">Nova partida</button></div></div><div class="admin-layout"><section class="panel"><div class="current-song"><div class="label">Cançó privada de l’administrador</div><div class="current-number" id="current-number"></div><h2 id="current-title">Preparats?</h2><p id="current-artist">El primer tema encara està per descobrir.</p><div class="song-owners"><strong>La tenen al cartró:</strong><span id="current-owners">—</span></div></div><div class="stats"><div class="stat"><b id="draw-count">0</b><span>cançons sonades</span></div><div class="stat"><b id="connected-count">0/${game.players.length}</b><span>jugadors connectats</span></div></div><div class="admin-controls"><button class="button secondary" id="pause-song">Pausar</button><button class="button secondary" id="reveal-song">Ha estat endevinada!!</button><button class="button primary draw-button" id="draw-song">Següent cançó</button></div><div class="history"><h3>Historial de la partida</h3><div class="history-list" id="history-list"><span class="empty">Encara no hi ha cançons.</span></div></div></section></div></main>`;
  const render = data => { state.game = data; const last = data.drawn.at(-1); const revealButton = document.querySelector('#reveal-song'); const drawButton = document.querySelector('#draw-song'); const owners = last ? data.players.filter(player => player.card?.cells?.some(cell => !cell.empty && String(cell.number) === String(last.playlistNumber))).map(player => player.name) : []; document.querySelector('#current-number').textContent = last ? `Número ${last.playlistNumber}` : ''; document.querySelector('#current-title').textContent = last?.title || 'Preparats?'; document.querySelector('#current-artist').textContent = last?.artist || 'El primer tema encara està per descobrir.'; document.querySelector('#current-owners').textContent = owners.length ? owners.join(', ') : (last ? 'Cap jugador connectat amb aquest tema' : '—'); document.querySelector('#draw-count').textContent = data.drawn.length; document.querySelector('#connected-count').textContent = `${data.players.filter(p=>p.connected).length}/${data.players.length}`; document.querySelector('#pause-song').textContent = data.paused ? 'Reprendre' : 'Pausar'; document.querySelector('#pause-song').disabled = !last; revealButton.disabled = data.revealed || !last; revealButton.textContent = data.revealed ? 'Endevinada ✓' : 'Ha estat endevinada!!'; revealButton.classList.toggle('feedback-success', data.revealed); drawButton.disabled = false; document.querySelector('#history-list').innerHTML = data.drawn.length ? data.drawn.slice().reverse().map(s=>`<span class="history-chip"><b>${esc(s.playlistNumber || s.number)}</b> · ${esc(s.title)} <small>${esc(s.artist)}</small></span>`).join('') : '<span class="empty">Encara no hi ha cançons.</span>'; };
  render(game);
  document.querySelector('#spotify-login').addEventListener('click', async () => { try { await connectSpotify(adminUrl(`?admin=${id}`)); } catch (error) { alert(error.message); } });
  document.querySelector('#sync-playlist').addEventListener('click', async () => { const button = document.querySelector('#sync-playlist'); button.disabled = true; button.textContent = 'Sincronitzant...'; try { const result = await api('/api/spotify/sync-playlist', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({playlistId:game.playlist.id})}); button.textContent = `Playlist sincronitzada ✓ (${result.count})`; button.classList.add('feedback-success'); } catch (error) { button.disabled = false; button.textContent = 'Sincronitzar playlist'; alert(error.message); } });
  document.querySelector('#open-screen')?.addEventListener('click', () => openTvScreen(id));
  document.querySelector('#pause-song').addEventListener('click', async () => { try { render(await api(`/api/games/${id}/${state.game.paused ? 'resume' : 'pause'}`, {method:'POST'})); } catch (error) { alert(error.message); } });
  document.querySelector('#reveal-song').addEventListener('click', async () => { const button = document.querySelector('#reveal-song'); button.disabled = true; button.classList.add('feedback-loading'); button.textContent = 'Revelant...'; try { render(await api(`/api/games/${id}/reveal`, {method:'POST'})); button.classList.remove('feedback-loading'); button.classList.add('feedback-success'); } catch (error) { button.disabled = false; button.classList.remove('feedback-loading'); button.classList.add('feedback-error'); button.textContent = 'Error en revelar'; setTimeout(() => { button.classList.remove('feedback-error'); button.textContent = 'Ha estat endevinada!!'; }, 1800); alert(error.message); } });
  document.querySelector('#draw-song').addEventListener('click', async () => { const button = document.querySelector('#draw-song'); button.disabled = true; button.classList.add('feedback-loading'); button.textContent = 'Reproduint...'; try { const updated = await api(`/api/games/${id}/draw`, {method:'POST'}); render(updated); button.classList.remove('feedback-loading'); button.classList.add('feedback-success'); button.textContent = 'Cançó sonant ✓'; setTimeout(() => { button.classList.remove('feedback-success'); button.textContent = 'Següent cançó'; }, 1800); } catch (error) { button.disabled = false; button.classList.remove('feedback-loading'); button.classList.add('feedback-error'); button.textContent = 'Error en reproduir'; setTimeout(() => { button.classList.remove('feedback-error'); button.textContent = 'Següent cançó'; }, 1800); alert(error.message); } });
  document.querySelector('#new-room').addEventListener('click', () => location.href = adminUrl());
  pollTimer = setInterval(async () => { try { render(await api(`/api/games/${id}`)); } catch {} }, 1800);
}

async function hostView(id) {
  document.title = 'Control · Bingo Musical';
  let game = await api(`/api/games/${id}`); state.game = game;
  if (game.gameType === 'karaoke') return karaokeAdminView(id, game);
  const spotify = await api('/api/spotify/status');
  const noPlayers = game.gameType === 'discovery';
  app.innerHTML = `<main class="admin-page"><div class="game-head admin-head"><div><div class="eyebrow">Control de la partida${noPlayers ? ' · Descobriment' : ` · <span class="room-code">${esc(id)}</span>`}</div><h1>La partida està en joc.</h1><p class="game-playlist">Playlist: <strong>${esc(game.playlist.name)}</strong> · ${game.playlist.songCount} cançons</p></div><div class="host-actions">${isAdminPc ? '<button class="button secondary" id="open-screen" type="button">Obrir pantalla</button>' : ''}<button class="button secondary" id="pair-tv" type="button">Vincular TV</button><button class="button secondary" id="new-room">Nova partida</button><button class="button danger" id="finish-game" type="button">Finalitzar partida</button></div></div>${deviceSelectorHtml()}<div class="admin-dashboard ${noPlayers ? 'is-solo' : ''}"><section class="panel admin-main"><div class="current-song"><div class="label">Cançó que està sonant</div><div class="current-number" id="current-number"></div><h2 id="current-title">Preparats?</h2><p class="current-song-meta"><span id="current-year"></span><span id="current-artist">Esperant la primera cançó.</span></p><div class="song-owners" ${noPlayers ? 'hidden' : ''}><strong>La tenen al cartró:</strong><span id="current-owners">—</span></div><button class="button primary reveal-admin" id="reveal-song" type="button">Revela</button></div><div class="admin-controls radio-controls"><button class="button secondary" id="pause-song" type="button">⏸ Pausa</button><button class="button secondary" id="resume-song" type="button">▶ Play</button><button class="button primary draw-button" id="draw-song" type="button">⏭ Next</button></div>${game.config?.lyrics && game.config.lyrics !== 'off' ? `<div class="lyrics-sync"><span>Sincronització de la lletra</span><button class="button secondary" id="lyrics-earlier" type="button">− 0,5 s</button><b id="lyrics-offset">${((game.playback?.offsetMs || 0) / 1000).toFixed(1).replace('.', ',')} s</b><button class="button secondary" id="lyrics-later" type="button">+ 0,5 s</button></div>` : ''}<div class="history"><div class="history-heading"><h3>Cançons que han sonat</h3><span id="draw-count">0</span></div><div class="history-list" id="history-list"><span class="empty">Encara no hi ha cançons.</span></div></div></section><aside class="panel admin-participants" ${noPlayers ? 'hidden' : ''}><div class="eyebrow">Sala en directe</div><h2>Participants</h2><div class="participant-list" id="admin-players"></div></aside></div></main>`;
  const render = data => { window.deviceSelectorUpdate?.(data); state.game = data; const last = data.drawn.at(-1); const drawnNumbers = new Set(data.drawn.map(song => String(song.playlistNumber || song.number))); const owners = last ? data.players.filter(player => player.card?.cells?.some(cell => !cell.empty && String(cell.number) === String(last.playlistNumber))).map(player => player.name) : []; document.querySelector('#current-number').textContent = last ? `${noPlayers ? 'Número' : 'Bingo'} ${last.playlistNumber}` : ''; document.querySelector('#current-title').textContent = last?.title || 'Preparats?'; document.querySelector('#current-year').textContent = last?.year || ''; document.querySelector('#current-artist').textContent = last?.artist || 'Esperant la primera cançó.'; document.querySelector('#current-owners').textContent = owners.length ? owners.join(', ') : (last ? 'Cap participant la té al cartró' : '—'); document.querySelector('#draw-count').textContent = data.drawn.length; document.querySelector('#admin-players').innerHTML = data.players.length ? data.players.map(player => { const marked = player.card?.cells?.filter(cell => !cell.empty && drawnNumbers.has(String(cell.number))).length || 0; return `<div class="admin-player ${player.connected ? 'is-connected' : ''}"><span class="player-dot ${player.connected ? 'connected' : ''}"></span><strong>${esc(player.name)}</strong><span class="marked-count">${marked} marcades</span></div>`; }).join('') : '<span class="empty">Encara no hi ha participants.</span>'; document.querySelector('#pause-song').disabled = !last || data.paused; document.querySelector('#resume-song').disabled = !last || !data.paused; document.querySelector('#draw-song').disabled = data.drawn.length >= data.maxSongs; const revealButton = document.querySelector('#reveal-song'); revealButton.disabled = !last || data.revealed; revealButton.textContent = data.revealed ? 'Cançó revelada ✓' : 'Revela'; document.querySelector('#history-list').innerHTML = data.drawn.length ? data.drawn.slice().sort((a,b) => Number(a.playlistNumber || a.number) - Number(b.playlistNumber || b.number)).map(song => `<div class="history-row"><b>${esc(song.playlistNumber || song.number)}</b><span>${esc(song.title)}</span><small>${esc(song.artist)}${song.year ? ` · ${esc(song.year)}` : ''}</small></div>`).join('') : '<span class="empty">Encara no hi ha cançons.</span>'; };
  render(game);
  mountDeviceSelector(id, game);
  document.querySelector('#open-screen')?.addEventListener('click', () => openTvScreen(id));
  document.querySelector('#pair-tv')?.addEventListener('click', () => pairTvDialog(id));
  document.querySelector('#new-room').addEventListener('click', () => location.href = adminUrl());
  for (const [selector, deltaMs] of [['#lyrics-earlier', -500], ['#lyrics-later', 500]]) document.querySelector(selector)?.addEventListener('click', async () => { try { const result = await api(`/api/games/${id}/lyrics/offset`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ deltaMs }) }); document.querySelector('#lyrics-offset').textContent = `${(result.offsetMs / 1000).toFixed(1).replace('.', ',')} s`; } catch (error) { alert(error.message); } });
  document.querySelector('#pause-song').addEventListener('click', async () => { try { render(await api(`/api/games/${id}/pause`, {method:'POST'})); } catch (error) { alert(error.message); } });
  document.querySelector('#resume-song').addEventListener('click', async () => { try { render(await api(`/api/games/${id}/resume`, {method:'POST'})); } catch (error) { alert(error.message); } });
  document.querySelector('#reveal-song').addEventListener('click', async () => { try { render(await api(`/api/games/${id}/reveal`, {method:'POST'})); } catch (error) { alert(error.message); } });
  document.querySelector('#draw-song').addEventListener('click', async () => { const button = document.querySelector('#draw-song'); button.disabled = true; button.textContent = '⏭ Reproduint...'; try { render(await api(`/api/games/${id}/draw`, {method:'POST'})); } catch (error) { button.disabled = false; button.textContent = '⏭ Next'; alert(error.message); } });
  document.querySelector('#finish-game').addEventListener('click', async event => {
    if (!confirm('Vols finalitzar la partida? Jugadors i pantalla de TV en seran fora i no es podrà recuperar.')) return;
    const button = event.currentTarget; button.disabled = true;
    try { await api(`/api/games/${id}/close`, {method:'POST'}); if (pollTimer) clearInterval(pollTimer); location.href = adminUrl(); } catch (error) { button.disabled = false; alert(error.message); }
  });
  pollTimer = setInterval(async () => { try { const next = await api(`/api/games/${id}`); if (next.status === 'finished') { clearInterval(pollTimer); alert('Partida finalitzada'); location.href = adminUrl(); return; } render(next); } catch {} }, 1000);
}

async function screenView(id, tv = null) {
  document.title = 'Screen · Bingo Musical';
  const initial = await api(`/api/games/${id}?view=screen`);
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
  app.innerHTML = `<main class="screen-page"><section class="screen-layout"><div class="screen-status"><div class="screen-reveal" id="screen-reveal"><span>La cançó sonarà aquí</span><b>Esperant la següent cançó…</b></div><div class="screen-lyrics-zone"><div class="screen-lyrics" id="screen-lyrics" aria-live="off" hidden></div>${showList ? '<div class="screen-songlist" id="screen-songlist" hidden></div>' : ''}</div></div><div class="screen-qr${karaoke ? ' is-karaoke' : ''}">${discovery && !showList ? '' : `<div class="screen-qr-head"><div class="eyebrow">${discovery ? 'Llista de cançons' : karaoke ? 'Uneix-te al karaoke' : 'Uneix-te al bingo musical'}</div><div class="screen-qr-code">${qrSvg}</div><strong>${discovery ? 'Escaneja per veure la llista de cançons' : karaoke ? 'Escaneja per fer peticions' : 'Escaneja per triar el teu nom'}</strong><div class="join-url">${esc(joinUrl)}</div>${karaoke ? `<div class="screen-room-code">Codi de sala <b>${esc(id)}</b></div>` : ''}</div>`}<div class="screen-players-zone"><div class="eyebrow" id="screen-zone-title">${discovery ? 'Cançons descobertes' : karaoke ? 'Cua de peticions' : 'Jugadors connectats'}</div><div class="screen-players${karaoke ? ' is-queue' : ''}" id="screen-players"></div></div></div></section></main>`;
  const render = data => { if (data.status === 'finished') return renderFinished('screen'); if (discovery) { const found = data.drawn.filter(song => song.title).slice().sort((a, b) => Number(a.playlistNumber) - Number(b.playlistNumber)); document.querySelector('#screen-zone-title').textContent = `Cançons descobertes · ${data.drawn.length} de ${data.maxSongs}`; document.querySelector('#screen-players').innerHTML = showList ? '' : found.map(song => `<div class="screen-player"><b>${esc(song.playlistNumber)}</b> · ${esc(song.title)} <small>${esc(song.artist)}</small></div>`).join(''); } else if (karaoke) { const queue = data.karaoke?.queue || []; document.querySelector('#screen-players').innerHTML = queue.length ? queue.map((item, index) => `<div class="screen-player screen-queue-item"><b>${index + 1}</b><span><strong>${esc(item.title)}</strong><small>${esc(item.artist)}</small><em>Demanada per ${esc(item.name)}</em></span></div>`).join('') : '<div class="screen-queue-empty">Cap petició. Escaneja el QR i fes la teva!</div>'; } else document.querySelector('#screen-players').innerHTML = data.players.map(p=>`<div class="screen-player"><span class="player-dot ${p.connected?'connected':''}"></span>${esc(p.name)}</div>`).join(''); const last = data.drawn.at(-1); const reveal = document.querySelector('#screen-reveal'); if (data.status !== 'playing') { reveal.className = 'screen-reveal'; reveal.innerHTML = '<span>Sala preparada</span><b>Esperant l’inici…</b>'; } else if (data.revealed && last?.title) { reveal.className = 'screen-reveal revealed'; reveal.innerHTML = `${last.image ? `<img src="${esc(last.image)}" alt="" />` : ''}<div class="screen-song-text"><b>${esc(last.title)}</b><strong>${esc(last.artist)}</strong>${last.year && !karaoke ? `<small class="screen-song-year">${esc(last.year)}</small>` : ''}${karaoke && last.requestedBy ? `<small class="screen-song-year">Demanada per ${esc(last.requestedBy)}</small>` : ''}</div>${!karaoke && (last.playlistNumber || last.number) ? `<div class="screen-song-number" aria-label="Número de cançó">${esc(last.playlistNumber || last.number)}</div>` : ''}`; } else if (last?.title) { reveal.className = 'screen-reveal'; reveal.innerHTML = '<span>Cançó en joc</span><b>Endevina-la!</b>'; } else { reveal.className = 'screen-reveal'; reveal.innerHTML = karaoke ? '<span>Karaoke</span><b>Escaneja el QR i demana la teva cançó!</b>' : '<span>Partida iniciada</span><b>Preparats?</b>'; } };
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
  const actions = syncOnly ? '' : '<button type="button" class="tv-control" id="tv-play" hidden>Reprodueix</button><button type="button" class="tv-control" id="tv-toggle">Pausa</button><button type="button" class="tv-control" id="tv-reveal">Revela</button><button type="button" class="tv-control" id="tv-draw">Nova cançó</button>';
  bar.innerHTML = `<div class="tv-controls-msg" id="tv-controls-msg" role="status"></div><div class="tv-controls-row">${actions}<div class="tv-controls-sync" id="tv-sync" hidden><span class="tv-sync-label">Lletra</span><button type="button" class="tv-control tv-control-sm" id="tv-earlier">− 0,5 s</button><b class="tv-sync-offset" id="tv-offset">0,0 s</b><button type="button" class="tv-control tv-control-sm" id="tv-later">+ 0,5 s</button></div></div>`;
  document.body.appendChild(bar);
  const get = selector => bar.querySelector(selector);
  const play = get('#tv-play'); const toggle = get('#tv-toggle'); const reveal = get('#tv-reveal'); const draw = get('#tv-draw'); const message = get('#tv-controls-msg');
  const sync = get('#tv-sync'); const earlier = get('#tv-earlier'); const later = get('#tv-later'); const offsetLabel = get('#tv-offset');
  const buttons = [play, toggle, reveal, draw, earlier, later].filter(Boolean);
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
  const stored = () => { try { return JSON.parse(localStorage.getItem(storageKey) || 'null'); } catch { return null; } };
  const forget = () => localStorage.removeItem(storageKey);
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
        localStorage.setItem(storageKey, JSON.stringify(tv));
        status = { status: 'pending', code: session.code };
      } catch { paint('', 'Sense connexió amb el servidor. Reintentant…'); await wait(3000); continue; }
    }
    if (status.status === 'paired') break;
    paint(status.code);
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
  app.innerHTML = `<main class="mobile-page mobile-join-page">${brand()}<div class="eyebrow" style="margin-top:38px">Bingo Musical Player</div><h1 class="mobile-title">Entra a la<br><span>sala.</span></h1><p style="color:var(--muted);line-height:1.5">Escriu el teu nom i el codi que t’ha donat l’organitzador.</p><form id="join-form" class="join-form"><label for="room-code">Codi de sala</label><div class="room-field"><input id="room-code" name="room" maxlength="12" autocomplete="off" autocapitalize="characters" placeholder="Ex. A1B2C3" value="${esc(String(id).toUpperCase())}" required /><button class="button secondary" type="button" id="scan-qr">Escaneja QR</button></div><label for="player-name">Nom del jugador</label><input id="player-name" name="name" maxlength="32" autocomplete="name" placeholder="Ex. Laia" value="${esc(playerName)}" required autofocus /><button class="button primary" type="submit">Entrar a la sala</button></form><div id="mobile-error"></div></main>`;
  const checkRoom = async code => { const error = document.querySelector('#mobile-error'); error.innerHTML = ''; if (!code) return; try { await api(`/api/games/${encodeURIComponent(code)}?view=player`); } catch (failure) { error.innerHTML = `<div class="notice">${esc(failure.message)}</div>`; } };
  checkRoom(String(id).trim().toUpperCase());
  document.querySelector('#scan-qr').addEventListener('click', () => scanRoomQr(async code => { if (await songListView(code)) return; document.querySelector('#room-code').value = code; checkRoom(code); document.querySelector('#player-name').focus(); }));
  document.querySelector('#join-form').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget; const button = form.querySelector('button'); const roomCode = form.room.value.trim().toUpperCase(); const name = form.name.value.trim();
    button.disabled = true; document.querySelector('#mobile-error').innerHTML = '';
    try {
      const joined = await api(`/api/games/${encodeURIComponent(roomCode)}/join`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({name})});
      sessionStorage.setItem(`bingo-player-${roomCode}`, joined.player.id); sessionStorage.setItem(`bingo-token-${roomCode}`, joined.joinToken); state.player = joined.player; state.card = joined.card; state.game = joined.game;
      if (joined.game.gameType === 'karaoke') return karaokePlayerView(roomCode);
      if (joined.card) renderCard(roomCode); else renderWaiting(roomCode);
    } catch (error) { if (/finalitzada/i.test(error.message)) return renderFinished(); button.disabled = false; document.querySelector('#mobile-error').innerHTML = `<div class="notice">${esc(error.message)}</div>`; }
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
  app.innerHTML = `<main class="mobile-page mobile-waiting"><div class="brand"><span class="brand-mark">♫</span><span>Bingo <em>Musical</em></span></div><div class="waiting-mark">✓</div><div class="eyebrow">Sala ${esc(id)}</div><h1 class="mobile-title">Ja hi ets,<br><span>${esc(state.player.name)}.</span></h1><p class="waiting-copy">La teva entrada està confirmada. Espera que l’organitzador faci sonar la primera cançó.</p><div class="waiting-loader"><i></i><i></i><i></i></div></main>`;
  const joinToken = sessionStorage.getItem(`bingo-token-${id}`);
  pollTimer = setInterval(async () => { try { const next = await api(`/api/games/${id}?view=player`); state.game = next; if (next.status === 'finished') return renderFinished(); await api(`/api/games/${id}/heartbeat`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({playerId:state.player.id, joinToken})}); if (next.status === 'playing') { const joined = await api(`/api/games/${id}/join`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({playerId:state.player.id, joinToken})}); state.player = joined.player; state.card = joined.card; state.game = joined.game; clearInterval(pollTimer); renderCard(id); } } catch {} }, 500);
}

function renderCard(id) {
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
  const cardHtml = `<section class="card-sheet"><div class="bingo-grid" id="bingo-grid" style="--bingo-columns:${esc(state.card.columns)};--bingo-rows:${esc(state.card.rows)}">${state.card.cells.map(renderCell).join('')}</div></section>`;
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

(async function start() { try { if (pollTimer) clearInterval(pollTimer); setupPwa(); await restoreOAuthSession(); if (isSmartTvEntry) await smartTvView(); else if (isPlayerEntry) { if (room && await songListView(room)) return; if (room) await mobileView(room); else await playerHome(); } else if (params.get('screen')) await screenView(params.get('screen')); else if (params.get('admin') || params.get('host')) await hostView(params.get('admin') || params.get('host')); else if (params.get('setup')) await wizardView(params.get('setup')); else if (params.get('new')) await wizardView(); else await home(); } catch (error) { app.innerHTML = `<main><div class="panel"><h2>No s’ha pogut obrir la partida</h2><p class="sub">${esc(error.message)}</p><a class="button primary" href="${homeUrl}" style="display:inline-block;text-decoration:none">Tornar a l’inici</a></div></main>`; } })();
