const app = document.querySelector('#app');
const params = new URLSearchParams(location.search);
const room = params.get('room');
const pathname = location.pathname.replace(/\/+$/, '') || '/';
const hostname = location.hostname.toLowerCase();
const isPlayerEntry = hostname.startsWith('player.') || pathname === '/player' || pathname.startsWith('/player/');
const isAdminEntry = !isPlayerEntry;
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
const api = async (url, options = {}) => { const headers = new Headers(options.headers || {}); const token = isAdminEntry ? localStorage.getItem('bingo-organizer-access-token') : null; if (token && !headers.has('Authorization')) headers.set('Authorization', `Bearer ${token}`); const response = await fetch(url, { ...options, headers }); const raw = await response.text(); let data = {}; try { data = raw ? JSON.parse(raw) : {}; } catch { if (!response.ok) throw new Error(raw || `Error HTTP ${response.status}`); throw new Error('Resposta invàlida del servidor'); } if (!response.ok) throw new Error(data.error || raw || 'Hi ha hagut un error'); return data; };

function setupPwa() {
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
async function restoreOAuthSession() { const fragment = new URLSearchParams(location.hash.replace(/^#/, '')); const token = fragment.get('access_token'); if (!token || !isAdminEntry) return; localStorage.setItem('bingo-organizer-access-token', token); history.replaceState({}, document.title, `${location.pathname}${location.search}`); }
function authClient(config) { if (!config.configured || !window.supabase?.createClient) throw new Error('L\'autenticació no està configurada'); return window.supabase.createClient(config.url, config.publishableKey, { auth: { flowType: 'implicit', persistSession: false } }); }
function authErrorMessage(error) { const m = String(error?.message || ''); if (/invalid login credentials/i.test(m)) return 'Correu o contrasenya incorrectes'; if (/already registered/i.test(m)) return 'Aquest correu ja està registrat'; if (/email not confirmed/i.test(m)) return 'Cal confirmar el correu abans d\'entrar'; if (/password/i.test(m) && /(least|short|weak)/i.test(m)) return 'La contrasenya és massa feble (mínim 6 caràcters)'; if (/valid email|invalid.*email/i.test(m)) return 'El correu no és vàlid'; return m || 'Error d\'autenticació'; }
async function signInWithEmail(email, password) { const client = authClient(await api('/api/auth/config')); const { data, error } = await client.auth.signInWithPassword({ email, password }); if (error) throw new Error(authErrorMessage(error)); localStorage.setItem('bingo-organizer-access-token', data.session.access_token); return { confirmed: true }; }
async function signUpWithEmail(email, password) { const client = authClient(await api('/api/auth/config')); const { data, error } = await client.auth.signUp({ email, password }); if (error) throw new Error(authErrorMessage(error)); if (!data.session) return { confirmed: false }; localStorage.setItem('bingo-organizer-access-token', data.session.access_token); return { confirmed: true }; }
async function signInWithGoogle() { const config = await api('/api/auth/config'); if (!config.configured || !window.supabase?.createClient) throw new Error('Google Auth no està configurat'); const client = window.supabase.createClient(config.url, config.publishableKey, { auth: { flowType: 'implicit', persistSession: false } }); const result = await client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${location.origin}${adminUrl()}` } }); if (result.error) throw result.error; }
async function connectSpotify(returnTo = '/') { const result = await api('/api/spotify/login', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ returnTo }) }); location.href = result.url; }

function brand() { return `<a class="brand" href="${homeUrl}"><span class="brand-mark">♫</span><span>Bingo <em>Musical</em></span></a>`; }

function spotifySetupGuide(spotify, editing = false) {
  const redirectUri = spotify.redirectUri || `${location.origin}/api/spotify/callback`;
  const website = location.origin;
  return `<div class="spotify-setup-guide" aria-labelledby="spotify-setup-title">
    <div class="spotify-guide-heading"><div><div class="eyebrow">${editing ? 'Canviar credencials' : 'Configura Spotify'}</div><h3 id="spotify-setup-title">${editing ? 'Les teves credencials de Spotify' : 'Si encara no tens Spotify Developer'}</h3></div><a class="spotify-guide-link" href="https://developer.spotify.com/dashboard" target="_blank" rel="noreferrer">Obrir Spotify Developer ↗</a></div>
    <p class="spotify-guide-intro">Crea una aplicació gratuïta a Spotify i enganxa aquí les seves credencials. Només cal fer-ho una vegada. El Client Secret es guarda xifrat i no es torna a mostrar.</p>
    <ol class="spotify-guide-steps">
      <li><strong>Entra al Dashboard</strong><span>Ves a <a href="https://developer.spotify.com/dashboard" target="_blank" rel="noreferrer">developer.spotify.com/dashboard</a> i prem <b>Create app</b>.</span></li>
      <li><strong>Omple el formulari de Spotify</strong><span><b>App name:</b> Bingo Musical</span><span><b>App description:</b> Connexió de Bingo Musical per llegir playlists i reproduir cançons.</span><span><b>Website:</b> ${esc(website)} (opcional)</span><span><b>Redirect URI:</b> <code id="spotify-redirect-uri">${esc(redirectUri)}</code> <button class="spotify-copy" type="button" id="spotify-copy-uri">Copia</button></span><span>Accepta els termes i prem <b>Save</b>.</span></li>
      <li><strong>Copia les credencials</strong><span>A la pàgina de l’app, copia <b>Client ID</b> i obre <b>View client secret</b> per copiar el <b>Client Secret</b>.</span></li>
      <li><strong>Enganxa-les aquí</strong>
        <form class="spotify-credentials-form" id="spotify-credentials-form" novalidate autocomplete="off">
          <label>Client ID<input type="text" id="spotify-client-id" value="${esc(spotify.clientId || '')}" autocomplete="off" autocapitalize="off" spellcheck="false" required /></label>
          <label>Client Secret<input type="password" id="spotify-client-secret" autocomplete="new-password" placeholder="${editing ? 'Deixa-ho buit per mantenir el secret actual' : ''}" ${editing ? '' : 'required'} /></label>
          <small class="login-message" id="spotify-credentials-message" role="alert"></small>
          <div class="spotify-credentials-buttons">${editing ? '<button class="button secondary" type="button" id="spotify-credentials-cancel">Cancel·la</button>' : ''}<button class="button" type="submit" id="spotify-credentials-save">Desa les credencials</button></div>
        </form>
      </li>
    </ol>
    <p class="spotify-guide-warning">No comparteixis el Client Secret. La Redirect URI ha de coincidir exactament amb la de la teva app de Spotify.</p>
  </div>`;
}

function spotifyConnectCard(spotify) {
  return `<div class="panel spotify-step-card"><div class="eyebrow">Segon pas</div><h2>${spotify.authenticated ? 'Spotify connectat' : 'Connecta amb Spotify'}</h2><p class="sub">${spotify.authenticated ? 'El teu compte de Spotify està connectat. Pots tornar-lo a connectar si cal.' : 'Les credencials ja estan desades. Ara connecta el teu compte de Spotify per poder crear una nova partida.'}</p><button class="button spotify-step-button" id="spotify-step-button" type="button"><span class="spotify-symbol-text">●</span> ${spotify.authenticated ? 'Reconnecta Spotify' : 'Connecta Spotify'}</button><small id="spotify-step-status" class="form-hint"></small><div class="spotify-manage"><span>App de Spotify: <code>${esc(spotify.clientId || '')}</code></span><button class="spotify-link" type="button" id="spotify-edit">Canviar credencials</button><button class="spotify-link is-danger" type="button" id="spotify-delete">Esborrar credencials i desconnectar</button></div></div>`;
}

const googleLogo = '<svg class="google-logo" viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.5 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.2 5.5-4.7 7.2l7.6 5.9c4.4-4.1 6.9-10.1 6.9-17.6z"/><path fill="#FBBC05" d="M10.5 28.7c-.5-1.5-.8-3-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>';

async function home() {
  let playlists = [];
  let spotify = { configured: false, authenticated: false };
  let auth = { authenticated: false };
  try { [spotify, auth] = await Promise.all([api('/api/spotify/status'), api('/api/auth/me')]); } catch {}
  try { playlists = spotify.authenticated ? await api('/api/spotify/playlists') : []; } catch { playlists = []; }
  let openGames = [];
  try { openGames = auth.authenticated ? (await api('/api/games')).games || [] : []; } catch { openGames = []; }
  const formatDate = ms => new Date(ms).toLocaleString('ca-ES', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const openGamesHtml = () => openGames.length ? `<section class="open-games" id="open-games"><h2>Partides obertes</h2>${openGames.map(item => `<article class="open-game"><div><strong>Sala ${esc(item.id)}</strong><small>${esc(formatDate(item.createdAt))}</small><span>${esc(item.playerCount)} jugadors · ${esc(item.drawnCount)} cançons reproduïdes</span></div><div class="open-game-actions"><button class="button primary" type="button" data-recover="${esc(item.id)}" data-status="${esc(item.status)}">Recuperar</button><button class="button secondary" type="button" data-close="${esc(item.id)}">Tancar</button></div></article>`).join('')}</section>` : '';
  const homeActionLabel = () => spotify.authenticated ? 'Nova Partida' : (spotify.configured ? 'Connecta Spotify' : 'Configura Spotify');
  const topbar = document.querySelector('#site-topbar');
  const userName = auth.authenticated ? (auth.user?.displayName || auth.user?.email || 'Usuari') : 'Convidat';
  const renderTopbar = () => { const name = auth.authenticated ? (auth.user?.displayName || auth.user?.email || 'Usuari') : 'Convidat'; if (topbar) topbar.innerHTML = `<a class="home-brand" href="${homeUrl}"><img src="/imgs/bingo_logo_icon.png" alt="Bingo Musical" /><span>Bingo <em>Musical</em></span></a><div class="topbar-user"><span class="session-state ${auth.authenticated ? 'is-connected' : ''}"><i></i>${auth.authenticated ? 'Connectat' : 'No connectat'}</span><strong title="${esc(name)}">${esc(name)}</strong><button class="spotify-top ${spotify.authenticated ? 'is-connected' : ''}" id="spotify-top" type="button"><svg class="spotify-symbol" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M7 10.1c3.6-1 6.9-.7 10 .8M7.8 13c2.8-.7 5.4-.5 7.9.6M9 15.6c2-.4 3.8-.2 5.5.5" fill="none" stroke="#15161a" stroke-linecap="round" stroke-width="1.5"/></svg><span>Reconnecta</span></button>${auth.authenticated ? '<button class="topbar-logout" id="topbar-logout" type="button" aria-label="Tanca la sessió">Tanca sessió</button>' : ''}</div>`; document.querySelector('#topbar-logout')?.addEventListener('click', () => { localStorage.removeItem('bingo-organizer-access-token'); sessionStorage.removeItem('pending-login-flow'); location.reload(); }); };
  renderTopbar();
  const authPanel = auth.authenticated
    ? `<div class="panel auth-panel"><strong>Sessió d’organitzador activa</strong><span>${esc(auth.user.displayName || auth.user.email)}</span><button class="button secondary" id="logout-organizer">Tancar sessió</button></div>`
    : '';
  app.innerHTML = `<main class="home-page"><section class="home-hero"><img class="home-logo" src="/imgs/bingo_logo.png" alt="Bingo Musical" /><p>Una festa. Una playlist. Un guanyador.</p><div class="home-actions">${auth.authenticated ? '' : '<button class="button home-action email-login" id="email-login" type="button">Login</button>'}<button class="button home-action ${auth.authenticated ? '' : 'google-login'}" id="home-action" type="button">${!auth.authenticated ? `${googleLogo}<span>Login amb Google</span>` : homeActionLabel()}</button></div><dialog class="login-dialog" id="login-dialog"><form id="login-form" novalidate><h2>Login</h2><label>Correu<input type="email" id="login-email" autocomplete="email" inputmode="email" required /></label><label>Contrasenya<input type="password" id="login-password" autocomplete="current-password" required /></label><small class="login-message" id="login-message" role="alert"></small><div class="login-buttons"><button class="button secondary" type="button" id="login-cancel">Cancel·la</button><button class="button secondary" type="button" id="login-signup">Sign up</button><button class="button" type="submit" id="login-ok">OK</button></div></form></dialog><small class="home-auth-status" id="home-auth-status" role="alert"></small>${openGamesHtml()}</section><div class="home-secondary" id="home-secondary"><section class="home-step-panel ${auth.authenticated ? '' : 'is-current'}" id="login-step">${authPanel}</section><section class="home-step-panel" id="spotify-step"></section></div></main>`;
  const secondary = document.querySelector('#home-secondary');
  const startGoogleLogin = async () => {
    const status = document.querySelector('#home-auth-status'); const button = document.querySelector('#home-action');
    if (status) status.textContent = '';
    sessionStorage.setItem('pending-login-flow', '1');
    if (button) button.disabled = true;
    try { await signInWithGoogle(); } catch (error) { sessionStorage.removeItem('pending-login-flow'); if (button) button.disabled = false; if (status) status.textContent = error.message; else alert(error.message); }
  };
  const loginDialog = document.querySelector('#login-dialog');
  if (loginDialog) {
    const emailInput = loginDialog.querySelector('#login-email'); const passInput = loginDialog.querySelector('#login-password'); const message = loginDialog.querySelector('#login-message'); const buttons = loginDialog.querySelectorAll('button');
    const closeLogin = () => { loginDialog.close(); emailInput.value = ''; passInput.value = ''; message.textContent = ''; };
    const submitLogin = async mode => {
      const email = emailInput.value.trim(); const password = passInput.value;
      if (!email || !password) { message.textContent = 'Cal omplir el correu i la contrasenya'; return; }
      message.textContent = ''; buttons.forEach(b => { b.disabled = true; });
      try {
        const result = mode === 'signup' ? await signUpWithEmail(email, password) : await signInWithEmail(email, password);
        if (!result.confirmed) { message.textContent = 'Compte creat. Revisa el correu per confirmar-lo abans d\'entrar.'; return; }
        sessionStorage.setItem('pending-login-flow', '1'); location.reload();
      } catch (error) { message.textContent = error.message; } finally { buttons.forEach(b => { b.disabled = false; }); }
    };
    document.querySelector('#email-login')?.addEventListener('click', () => { message.textContent = ''; loginDialog.showModal(); emailInput.focus(); });
    loginDialog.querySelector('#login-cancel').addEventListener('click', closeLogin);
    loginDialog.addEventListener('cancel', () => { emailInput.value = ''; passInput.value = ''; message.textContent = ''; });
    loginDialog.querySelector('#login-signup').addEventListener('click', () => submitLogin('signup'));
    loginDialog.querySelector('#login-form').addEventListener('submit', event => { event.preventDefault(); submitLogin('login'); });
  }
  const bindOpenGames = () => {
    document.querySelectorAll('[data-recover]').forEach(button => button.addEventListener('click', () => { location.href = adminUrl(`?admin=${encodeURIComponent(button.dataset.recover)}`); }));
    document.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click', async () => {
      if (!confirm(`Vols tancar la partida ${button.dataset.close}? Els jugadors en seran fora i no es podrà recuperar.`)) return;
      button.disabled = true;
      try { await api(`/api/games/${encodeURIComponent(button.dataset.close)}/close`, { method: 'POST' }); openGames = openGames.filter(item => item.id !== button.dataset.close); const section = document.querySelector('#open-games'); if (section) { const holder = document.createElement('div'); holder.innerHTML = openGamesHtml(); section.replaceWith(...holder.childNodes); } bindOpenGames(); } catch (error) { button.disabled = false; alert(error.message); }
    }));
  };
  bindOpenGames();
  const setStep = step => { secondary.classList.add('is-visible'); document.querySelector('#login-step')?.classList.toggle('is-current', step === 'login'); document.querySelector('#spotify-step')?.classList.toggle('is-current', step === 'spotify'); secondary.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  const refreshState = async () => { try { [spotify, auth] = await Promise.all([api('/api/spotify/status'), api('/api/auth/me')]); } catch {} renderTopbar(); bindSpotifyTop(); const homeAction = document.querySelector('#home-action'); if (homeAction && auth.authenticated) homeAction.textContent = homeActionLabel(); renderSpotifyStep(); };
  document.querySelector('#home-action').addEventListener('click', () => { if (!auth.authenticated) return startGoogleLogin(); if (!spotify.authenticated) return setStep('spotify'); location.href = adminUrl('?new=1'); });
  const bindSpotifyTop = () => document.querySelector('#spotify-top')?.addEventListener('click', () => { if (!auth.authenticated) return startGoogleLogin(); renderSpotifyStep(); setStep('spotify'); });
  bindSpotifyTop();
  let spotifyEditing = false;
  function renderSpotifyStep() {
    const step = document.querySelector('#spotify-step');
    if (!step) return;
    const form = !spotify.configured || spotifyEditing;
    step.innerHTML = form ? spotifySetupGuide(spotify, spotifyEditing && spotify.configured) : spotifyConnectCard(spotify);
    document.querySelector('#spotify-copy-uri')?.addEventListener('click', async event => { try { await navigator.clipboard.writeText(document.querySelector('#spotify-redirect-uri').textContent); event.currentTarget.textContent = 'Copiada'; } catch { event.currentTarget.textContent = 'Copia-la a mà'; } });
    document.querySelector('#spotify-credentials-cancel')?.addEventListener('click', () => { spotifyEditing = false; renderSpotifyStep(); });
    document.querySelector('#spotify-credentials-form')?.addEventListener('submit', async event => {
      event.preventDefault();
      const message = document.querySelector('#spotify-credentials-message');
      const button = document.querySelector('#spotify-credentials-save');
      const clientId = document.querySelector('#spotify-client-id').value.trim();
      const clientSecret = document.querySelector('#spotify-client-secret').value.trim();
      message.textContent = '';
      if (!clientId) { message.textContent = 'Falta el Client ID'; return; }
      if (!clientSecret && !(spotify.configured && clientId === spotify.clientId)) { message.textContent = 'Falta el Client Secret'; return; }
      button.disabled = true; button.textContent = 'Validant...';
      try { await api('/api/spotify/credentials', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ clientId, clientSecret }) }); spotifyEditing = false; await refreshState(); }
      catch (error) { message.textContent = error.message; button.disabled = false; button.textContent = 'Desa les credencials'; }
    });
    document.querySelector('#spotify-edit')?.addEventListener('click', () => { spotifyEditing = true; renderSpotifyStep(); });
    document.querySelector('#spotify-delete')?.addEventListener('click', async () => {
      if (!confirm('Vols esborrar les credencials de Spotify? També es desconnectarà el teu compte i hauràs de tornar-lo a connectar.')) return;
      const status = document.querySelector('#spotify-step-status');
      try { await api('/api/spotify/credentials', { method: 'DELETE' }); spotifyEditing = false; await refreshState(); } catch (error) { status.textContent = error.message; }
    });
    document.querySelector('#spotify-step-button')?.addEventListener('click', async () => { const status = document.querySelector('#spotify-step-status'); status.textContent = 'Obrint Spotify...'; sessionStorage.setItem('spotify-login-flow', '1'); try { await connectSpotify(adminUrl()); } catch (error) { status.textContent = error.message; } });
  }
  renderSpotifyStep();
  document.querySelector('#logout-organizer')?.addEventListener('click', () => { localStorage.removeItem('bingo-organizer-access-token'); location.reload(); });
  if (auth.authenticated && sessionStorage.getItem('pending-login-flow')) { sessionStorage.removeItem('pending-login-flow'); if (!spotify.authenticated) setStep('spotify'); }
}

async function wizardView(existingId = '') {
  document.title = 'Nova partida · Bingo Musical';
  const json = body => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const steps = ['Joc i configuració', 'Llista de Spotify', 'Inici del joc'];
  const wizard = { step: existingId ? 3 : 1, gameType: 'bingo', config: { rows: '', columns: '', numbersPerRow: '', lyrics: 'after-reveal', lyricsOn: true }, playlist: null, gameId: existingId, game: null };
  let catalog = null; let playlists = []; let starting = false; let creating = false;
  showLoading('Preparant la partida...');
  try {
    if (existingId) {
      wizard.game = await api(`/api/games/${existingId}`);
      if (wizard.game.status === 'playing') { location.href = adminUrl(`?admin=${encodeURIComponent(existingId)}`); return; }
      wizard.gameId = wizard.game.id;
    } else {
      const [auth, spotify] = await Promise.all([api('/api/auth/me'), api('/api/spotify/status')]);
      if (!auth.authenticated || !spotify.authenticated) { location.href = homeUrl; return; }
      catalog = await api('/api/games/catalog');
      const defaults = catalog.games.find(item => item.id === 'bingo').defaults;
      wizard.config = { rows: String(defaults.rows), columns: String(defaults.columns), numbersPerRow: String(defaults.numbersPerRow), lyrics: !defaults.lyrics || defaults.lyrics === 'off' ? 'after-reveal' : defaults.lyrics, lyricsOn: defaults.lyrics !== 'off' };
      try { playlists = await api('/api/spotify/playlists'); } catch { playlists = []; }
    }
  } finally { hideLoading(); }

  const limits = catalog?.limits.bingo; const songLimits = catalog?.playlistSongs;
  const parse = value => /^\s*\d+\s*$/.test(String(value)) ? Number.parseInt(value, 10) : NaN;
  const numericConfig = () => ({ rows: parse(wizard.config.rows), columns: parse(wizard.config.columns), numbersPerRow: parse(wizard.config.numbersPerRow) });
  const configErrors = () => {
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
    if (count < songLimits.min || count > songLimits.max) return `Ha de tenir entre ${songLimits.min} i ${songLimits.max} cançons`;
    if (count < columns) return `Necessita almenys ${columns} cançons (una per columna)`;
    if (count < rows * numbersPerRow) return `Necessita almenys ${rows * numbersPerRow} cançons per al cartró`;
    return '';
  };
  const stepper = () => `<ol class="wizard-steps">${steps.map((label, index) => `<li class="${index + 1 === wizard.step ? 'is-current' : ''} ${index + 1 < wizard.step ? 'is-done' : ''}"><b>${index + 1}</b><span>${esc(label)}</span></li>`).join('')}</ol>`;
  const frame = (title, content) => { app.innerHTML = `<main class="setup-page wizard-page"><div class="setup-head"><h1>${esc(title)}</h1>${wizard.step === 3 && isAdminPc ? '<button class="button secondary" id="open-screen" type="button">Obrir pantalla</button>' : ''}</div>${stepper()}${content}</main>`; };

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
    frame('Nova partida', `<section class="panel wizard-panel"><div class="eyebrow">Pas 1</div><h2>Quin joc vols jugar?</h2><div class="wizard-games">${catalog.games.map(item => `<button type="button" class="wizard-game ${item.id === wizard.gameType ? 'selected' : ''}" data-game="${esc(item.id)}" ${item.available ? '' : 'disabled aria-disabled="true"'}><strong>${esc(item.name)}</strong><small>${esc(item.description)}</small>${item.available ? '' : '<span class="wizard-badge">Aviat</span>'}</button>`).join('')}</div><h2 class="wizard-subtitle">Configuració del Bingo</h2><div class="wizard-fields">${[['rows', 'Files'], ['columns', 'Columnes'], ['numbersPerRow', 'Caselles amb cançó per fila']].map(([key, label]) => `<label class="wizard-field"><span>${label}</span><input type="number" inputmode="numeric" min="1" step="1" id="cfg-${key}" data-config="${key}" value="${esc(wizard.config[key])}" /><small class="wizard-error" id="err-${key}" role="alert"></small></label>`).join('')}</div><h2 class="wizard-subtitle">Lletra a la pantalla</h2><div class="wizard-fields wizard-fields-single"><label class="wizard-check"><input type="checkbox" id="cfg-lyrics-on" ${wizard.config.lyricsOn ? 'checked' : ''} /><span>Mostrar lletra</span></label><label class="wizard-field" id="lyrics-timing" ${wizard.config.lyricsOn ? '' : 'hidden'}><span>Quan es mostra la lletra de la cançó?</span><select id="cfg-lyrics" data-lyrics>${lyricsModes.filter(([value]) => value !== 'off').map(([value, label]) => `<option value="${value}" ${value === wizard.config.lyrics ? 'selected' : ''}>${label}</option>`).join('')}</select><small class="wizard-hint">Les lletres es descarreguen d’LRCLIB abans de començar.</small></label></div><p class="form-hint" id="wizard-summary"></p><div id="wizard-preview-slot"></div><div class="wizard-actions"><a class="button secondary" href="${homeUrl}">Cancel·la</a><button class="button primary" id="wizard-next" type="button">Següent</button></div></section>`);
    const refresh = () => {
      const errors = configErrors();
      for (const key of ['rows', 'columns', 'numbersPerRow']) { const input = document.querySelector(`#cfg-${key}`); input.classList.toggle('is-invalid', Boolean(errors[key])); document.querySelector(`#err-${key}`).textContent = errors[key] || ''; }
      const { rows, numbersPerRow } = numericConfig();
      document.querySelector('#wizard-summary').textContent = Object.keys(errors).length ? '' : `${rows * numbersPerRow} cançons per cartró (${numbersPerRow} per fila).`;
      document.querySelector('#wizard-preview-slot').innerHTML = Object.keys(errors).length ? '' : previewHtml();
      document.querySelector('#wizard-next').disabled = Object.keys(errors).length > 0;
    };
    document.querySelectorAll('.wizard-game:not([disabled])').forEach(button => button.addEventListener('click', () => { wizard.gameType = button.dataset.game; document.querySelectorAll('.wizard-game').forEach(item => item.classList.toggle('selected', item === button)); }));
    document.querySelectorAll('[data-config]').forEach(input => input.addEventListener('input', () => { wizard.config[input.dataset.config] = input.value; refresh(); }));
    document.querySelector('#cfg-lyrics').addEventListener('change', event => { wizard.config.lyrics = event.target.value; });
    document.querySelector('#cfg-lyrics-on').addEventListener('change', event => { wizard.config.lyricsOn = event.target.checked; document.querySelector('#lyrics-timing').hidden = !event.target.checked; });
    document.querySelector('#wizard-next').addEventListener('click', () => { if (Object.keys(configErrors()).length) return; wizard.step = 2; renderStep2(); });
    refresh();
  };

  const renderStep2 = () => {
    const list = playlists.length ? playlists.map(item => { const issue = playlistIssue(item); const selected = wizard.playlist?.id === item.id && !issue; return `<button type="button" class="setup-playlist ${selected ? 'selected' : ''}" data-playlist="${esc(item.id)}" ${issue ? 'disabled aria-disabled="true"' : ''}><span><strong>${esc(item.name)}</strong><small>${esc(issue || item.description || 'Playlist de Spotify')}</small></span><b>${esc(item.songCount)} <small>cançons</small></b></button>`; }).join('') : '<span class="empty">No s’ha trobat cap playlist al teu compte de Spotify.</span>';
    if (wizard.playlist && playlistIssue(wizard.playlist)) wizard.playlist = null;
    frame('Nova partida', `<section class="panel wizard-panel"><div class="eyebrow">Pas 2</div><h2>Quina música sona?</h2><div class="setup-playlist-list" id="setup-playlists">${list}</div><p class="form-hint wizard-error" id="wizard-status" role="alert"></p><div class="wizard-actions"><button class="button secondary" id="wizard-back" type="button">Enrere</button><button class="button primary" id="wizard-create" type="button" ${wizard.playlist ? '' : 'disabled'}>Crea la sala</button></div></section>`);
    document.querySelector('#wizard-back').addEventListener('click', () => { wizard.step = 1; renderStep1(); });
    document.querySelectorAll('.setup-playlist:not([disabled])').forEach(button => button.addEventListener('click', () => { wizard.playlist = playlists.find(item => item.id === button.dataset.playlist) || null; document.querySelectorAll('.setup-playlist').forEach(item => item.classList.toggle('selected', item === button)); document.querySelector('#wizard-create').disabled = !wizard.playlist; document.querySelector('#wizard-status').textContent = ''; }));
    document.querySelector('#wizard-create').addEventListener('click', async () => {
      if (!wizard.playlist || creating) return;
      creating = true; const button = document.querySelector('#wizard-create'); const status = document.querySelector('#wizard-status');
      button.disabled = true; status.textContent = '';
      const tvWindow = isAdminPc ? openTvScreen() : null;
      showLoading('Creant la sala...');
      try {
        const selected = wizard.playlist;
        const game = await api('/api/games', json({ gameType: wizard.gameType, config: { ...numericConfig(), lyrics: wizard.config.lyricsOn ? wizard.config.lyrics : 'off' }, playlistId: selected.id, playlistName: selected.name, playlistDescription: selected.description, spotifyUrl: selected.spotifyUrl, songCount: selected.songCount, players: [], cardFields: ['number', 'title', 'artist'] }));
        if (tvWindow && !tvWindow.closed) tvWindow.location.href = screenUrl(game.id);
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
    let offset = 0; let timedBatches = 0; let timedMs = 0; let timedSongs = 0;
    const paint = p => {
      const percent = p.total ? Math.round(p.done * 100 / p.total) : 0;
      const finished = p.done >= p.total;
      if (p.fetched > 0) { timedBatches++; timedMs += p.tookMs; timedSongs += p.fetched; }
      const seconds = !finished && timedBatches >= 2 && timedSongs ? Math.max(1, Math.ceil(timedMs / timedSongs * p.pending / 1000)) : 0;
      const notes = [seconds ? `Falten ~${seconds} s` : '', p.missing ? `${p.missing} sense lletra` : ''].filter(Boolean).join(' · ');
      box.innerHTML = `<div class="lyrics-progress-head"><span>${finished ? 'Lletres llestes' : 'Lletres'}</span><b>${p.done}/${p.total}</b></div><div class="lyrics-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${p.total}" aria-valuenow="${p.done}"><i style="width:${percent}%"></i></div>${notes ? `<small>${esc(notes)}</small>` : ''}`;
    };
    try {
      while (run === lyricsRun && document.querySelector('#lyrics-progress') === box) {
        const progress = await api(`/api/games/${id}/lyrics/prefetch`, json({ offset }));
        if (run !== lyricsRun) return;
        if (!progress.total) { box.hidden = true; return; }
        paint(progress); offset = progress.done;
        if (progress.done >= progress.total) return;
      }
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
  const spotify = await api('/api/spotify/status');
  app.innerHTML = `<main class="admin-page"><div class="game-head admin-head"><div><div class="eyebrow">Control de la partida · <span class="room-code">${esc(id)}</span></div><h1>La partida està en joc.</h1><p class="game-playlist">Playlist: <strong>${esc(game.playlist.name)}</strong> · ${game.playlist.songCount} cançons</p></div><div class="host-actions">${isAdminPc ? '<button class="button secondary" id="open-screen" type="button">Obrir pantalla</button>' : ''}<button class="button secondary" id="new-room">Nova partida</button><button class="button danger" id="finish-game" type="button">Finalitzar partida</button></div></div><div class="admin-dashboard"><section class="panel admin-main"><div class="current-song"><div class="label">Cançó que està sonant</div><div class="current-number" id="current-number"></div><h2 id="current-title">Preparats?</h2><p class="current-song-meta"><span id="current-year"></span><span id="current-artist">Esperant la primera cançó.</span></p><div class="song-owners"><strong>La tenen al cartró:</strong><span id="current-owners">—</span></div><button class="button primary reveal-admin" id="reveal-song" type="button">Revela</button></div><div class="admin-controls radio-controls"><button class="button secondary" id="pause-song" type="button">⏸ Pausa</button><button class="button secondary" id="resume-song" type="button">▶ Play</button><button class="button primary draw-button" id="draw-song" type="button">⏭ Next</button></div>${game.config?.lyrics && game.config.lyrics !== 'off' ? `<div class="lyrics-sync"><span>Sincronització de la lletra</span><button class="button secondary" id="lyrics-earlier" type="button">− 0,5 s</button><b id="lyrics-offset">${((game.playback?.offsetMs || 0) / 1000).toFixed(1).replace('.', ',')} s</b><button class="button secondary" id="lyrics-later" type="button">+ 0,5 s</button></div>` : ''}<div class="history"><div class="history-heading"><h3>Cançons que han sonat</h3><span id="draw-count">0</span></div><div class="history-list" id="history-list"><span class="empty">Encara no hi ha cançons.</span></div></div></section><aside class="panel admin-participants"><div class="eyebrow">Sala en directe</div><h2>Participants</h2><div class="participant-list" id="admin-players"></div></aside></div></main>`;
  const render = data => { state.game = data; const last = data.drawn.at(-1); const drawnNumbers = new Set(data.drawn.map(song => String(song.playlistNumber || song.number))); const owners = last ? data.players.filter(player => player.card?.cells?.some(cell => !cell.empty && String(cell.number) === String(last.playlistNumber))).map(player => player.name) : []; document.querySelector('#current-number').textContent = last ? `Bingo ${last.playlistNumber}` : ''; document.querySelector('#current-title').textContent = last?.title || 'Preparats?'; document.querySelector('#current-year').textContent = last?.year || ''; document.querySelector('#current-artist').textContent = last?.artist || 'Esperant la primera cançó.'; document.querySelector('#current-owners').textContent = owners.length ? owners.join(', ') : (last ? 'Cap participant la té al cartró' : '—'); document.querySelector('#draw-count').textContent = data.drawn.length; document.querySelector('#admin-players').innerHTML = data.players.length ? data.players.map(player => { const marked = player.card?.cells?.filter(cell => !cell.empty && drawnNumbers.has(String(cell.number))).length || 0; return `<div class="admin-player ${player.connected ? 'is-connected' : ''}"><span class="player-dot ${player.connected ? 'connected' : ''}"></span><strong>${esc(player.name)}</strong><span class="marked-count">${marked} marcades</span></div>`; }).join('') : '<span class="empty">Encara no hi ha participants.</span>'; document.querySelector('#pause-song').disabled = !last || data.paused; document.querySelector('#resume-song').disabled = !last || !data.paused; document.querySelector('#draw-song').disabled = data.drawn.length >= data.maxSongs; const revealButton = document.querySelector('#reveal-song'); revealButton.disabled = !last || data.revealed; revealButton.textContent = data.revealed ? 'Cançó revelada ✓' : 'Revela'; document.querySelector('#history-list').innerHTML = data.drawn.length ? data.drawn.slice().sort((a,b) => Number(a.playlistNumber || a.number) - Number(b.playlistNumber || b.number)).map(song => `<div class="history-row"><b>${esc(song.playlistNumber || song.number)}</b><span>${esc(song.title)}</span><small>${esc(song.artist)}${song.year ? ` · ${esc(song.year)}` : ''}</small></div>`).join('') : '<span class="empty">Encara no hi ha cançons.</span>'; };
  render(game);
  document.querySelector('#open-screen')?.addEventListener('click', () => openTvScreen(id));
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

async function screenView(id) {
  document.title = 'Screen · Bingo Musical';
  const network = await api('/api/network');
  const isLocalhost = ['localhost', '127.0.0.1', '::1'].includes(location.hostname);
  const joinBase = isLocalhost ? network.origin : location.origin;
  const joinUrl = `${joinBase}/player?room=${encodeURIComponent(id)}`;
  await loadScript('/vendor/qrcode.js');
  const qr = qrcode(0, 'M'); qr.addData(joinUrl); qr.make();
  const qrSvg = qr.createSvgTag({ cellSize: 8, margin: 2, scalable: true, alt: 'QR per unir-se a la partida' });
  app.innerHTML = `<main class="screen-page"><section class="screen-layout"><div class="screen-status"><div class="screen-reveal" id="screen-reveal"><span>La cançó sonarà aquí</span><b>Esperant la següent cançó…</b></div><div class="screen-lyrics-zone"><div class="screen-lyrics" id="screen-lyrics" aria-live="off" hidden></div></div></div><div class="screen-qr"><div class="screen-qr-head"><div class="eyebrow">Uneix-te al bingo musical</div><div class="screen-qr-code">${qrSvg}</div><strong>Escaneja per triar el teu nom</strong><div class="join-url">${esc(joinUrl)}</div></div><div class="screen-players-zone"><div class="eyebrow">Jugadors connectats</div><div class="screen-players" id="screen-players"></div></div></div></section></main>`;
  const render = data => { if (data.status === 'finished') return renderFinished('screen'); document.querySelector('#screen-players').innerHTML = data.players.map(p=>`<div class="screen-player"><span class="player-dot ${p.connected?'connected':''}"></span>${esc(p.name)}</div>`).join(''); const last = data.drawn.at(-1); const reveal = document.querySelector('#screen-reveal'); if (data.status !== 'playing') { reveal.className = 'screen-reveal'; reveal.innerHTML = '<span>Sala preparada</span><b>Esperant l’inici…</b>'; } else if (data.revealed && last?.title) { reveal.className = 'screen-reveal revealed'; reveal.innerHTML = `${last.image ? `<img src="${esc(last.image)}" alt="" />` : ''}<div class="screen-song-text"><b>${esc(last.title)}</b><strong>${esc(last.artist)}</strong>${last.year ? `<small class="screen-song-year">${esc(last.year)}</small>` : ''}</div>`; } else if (last?.title) { reveal.className = 'screen-reveal'; reveal.innerHTML = '<span>Cançó en joc</span><b>Endevina-la!</b>'; } else { reveal.className = 'screen-reveal'; reveal.innerHTML = '<span>Partida iniciada</span><b>Preparats?</b>'; } };
  // Lletra sincronitzada: es baixa un sol cop per cançó i el vers actiu es calcula amb el rellotge local.
  let lyricsData = null; let lyricsKey = ''; let lyricsRequest = 0; let clock = null; let paintedIndex = -2;
  const activeIndex = () => {
    if (!lyricsData?.synced) return -1;
    const elapsed = clock ? clock.elapsedMs + (clock.running ? performance.now() - clock.receivedAt : 0) : 0;
    let low = 0; let high = lyricsData.lines.length - 1; let result = -1;
    while (low <= high) { const middle = (low + high) >> 1; if (lyricsData.lines[middle].timeMs <= elapsed) { result = middle; low = middle + 1; } else high = middle - 1; }
    return result;
  };
  const paintLyrics = (force = false) => {
    const box = document.querySelector('#screen-lyrics'); if (!box) return;
    if (!lyricsData?.available) { if (!box.hidden) { box.hidden = true; box.innerHTML = ''; } paintedIndex = -2; return; }
    if (!lyricsData.synced) { if (box.hidden || force) { box.hidden = false; box.className = 'screen-lyrics is-plain'; box.innerHTML = `<p>${esc(lyricsData.plain)}</p>`; } return; }
    const index = activeIndex();
    if (!force && !box.hidden && index === paintedIndex) return;
    paintedIndex = index; box.hidden = false; box.className = 'screen-lyrics';
    const first = Math.max(0, index - 1);
    box.innerHTML = lyricsData.lines.slice(first, first + 4).map((line, offset) => `<p class="${first + offset === index ? 'is-current' : first + offset < index ? 'is-past' : ''}">${esc(line.text || '♪')}</p>`).join('');
  };
  const refreshLyrics = async data => {
    clock = data.playback ? { elapsedMs: data.playback.elapsedMs, running: data.playback.running, receivedAt: performance.now() } : null;
    const wanted = data.status === 'playing' && data.drawn.length && data.config?.lyrics !== 'off';
    const key = wanted ? `${data.drawn.length}:${data.revealed}` : '';
    if (key === lyricsKey) return; lyricsKey = key;
    const request = ++lyricsRequest;
    if (!wanted) { lyricsData = null; paintLyrics(true); return; }
    let next = null; try { next = await api(`/api/games/${id}/lyrics`); } catch {}
    if (request !== lyricsRequest) return;
    lyricsData = next; paintLyrics(true);
  };
  const refresh = async () => { const data = await api(`/api/games/${id}?view=screen`); render(data); await refreshLyrics(data); };
  await refresh();
  setInterval(() => paintLyrics(), 200);
  pollTimer = setInterval(async () => { try { await refresh(); } catch {} }, 1200);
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
        if (joined.card) renderCard(id); else renderWaiting(id);
        return;
      }
    } catch { sessionStorage.removeItem(`bingo-player-${id}`); sessionStorage.removeItem(`bingo-token-${id}`); }
  }
  app.innerHTML = `<main class="mobile-page mobile-join-page">${brand()}<div class="eyebrow" style="margin-top:38px">Bingo Musical Player</div><h1 class="mobile-title">Entra a la<br><span>sala.</span></h1><p style="color:var(--muted);line-height:1.5">Escriu el teu nom i el codi que t’ha donat l’organitzador.</p><form id="join-form" class="join-form"><label for="room-code">Codi de sala</label><div class="room-field"><input id="room-code" name="room" maxlength="12" autocomplete="off" autocapitalize="characters" placeholder="Ex. A1B2C3" value="${esc(String(id).toUpperCase())}" required /><button class="button secondary" type="button" id="scan-qr">Escaneja QR</button></div><label for="player-name">Nom del jugador</label><input id="player-name" name="name" maxlength="32" autocomplete="name" placeholder="Ex. Laia" value="${esc(playerName)}" required autofocus /><button class="button primary" type="submit">Entrar a la sala</button></form><div id="mobile-error"></div></main>`;
  const checkRoom = async code => { const error = document.querySelector('#mobile-error'); error.innerHTML = ''; if (!code) return; try { await api(`/api/games/${encodeURIComponent(code)}?view=player`); } catch (failure) { error.innerHTML = `<div class="notice">${esc(failure.message)}</div>`; } };
  checkRoom(String(id).trim().toUpperCase());
  document.querySelector('#scan-qr').addEventListener('click', () => scanRoomQr(code => { document.querySelector('#room-code').value = code; checkRoom(code); document.querySelector('#player-name').focus(); }));
  document.querySelector('#join-form').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget; const button = form.querySelector('button'); const roomCode = form.room.value.trim().toUpperCase(); const name = form.name.value.trim();
    button.disabled = true; document.querySelector('#mobile-error').innerHTML = '';
    try {
      const joined = await api(`/api/games/${encodeURIComponent(roomCode)}/join`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({name})});
      sessionStorage.setItem(`bingo-player-${roomCode}`, joined.player.id); sessionStorage.setItem(`bingo-token-${roomCode}`, joined.joinToken); state.player = joined.player; state.card = joined.card; state.game = joined.game;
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
  app.innerHTML = `<main class="mobile-page card-page"><section class="card-sheet"><div class="bingo-grid" id="bingo-grid" style="--bingo-columns:${esc(state.card.columns)};--bingo-rows:${esc(state.card.rows)}">${state.card.cells.map(renderCell).join('')}</div></section><div class="notice" style="margin-top:12px">Marca manualment les cançons que reconeguis. Si entres amb la partida començada, les cançons que ja han sonat apareixeran marcades inicialment.</div></main>`;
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

(async function start() { try { if (pollTimer) clearInterval(pollTimer); setupPwa(); await restoreOAuthSession(); if (isPlayerEntry) { if (room) await mobileView(room); else await playerHome(); } else if (params.get('screen')) await screenView(params.get('screen')); else if (params.get('admin') || params.get('host')) await hostView(params.get('admin') || params.get('host')); else if (params.get('setup')) await wizardView(params.get('setup')); else if (params.get('new')) await wizardView(); else await home(); } catch (error) { app.innerHTML = `<main><div class="panel"><h2>No s’ha pogut obrir la partida</h2><p class="sub">${esc(error.message)}</p><a class="button primary" href="${homeUrl}" style="display:inline-block;text-decoration:none">Tornar a l’inici</a></div></main>`; } })();
