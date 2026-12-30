// Mode supabase: accés de l'organitzador (login, credencials de Spotify) i pantalla d'inici.
// El servidor el serveix com a /admin-home.js quan BINGO_MODE=supabase. Exposa les globals `home`, `ensureAdminReady`, `adminAuthToken` i `restoreOAuthSession`; la resta del front (app.js) només usa aquestes.
// supabase-js només es descarrega quan hi ha un login en curs.
import { connectSpotify, homeLinksHtml } from '/js/admin/home-links.js';
import { api } from '/js/core/api.js';
import { registerAuth } from '/js/core/auth.js';
import { hideLoading, loadScript, showLoading } from '/js/core/dom.js';
import { adminUrl, app, homeUrl, isAdminEntry, isAdminPc, params } from '/js/core/env.js';
import { esc } from '/js/core/format.js';
import { startKaraoke } from '/js/karaoke.js';

const ensureSupabaseLib = () => window.supabase?.createClient ? Promise.resolve() : loadScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2');
const authLoadingEnabled = true;
const adminAuthToken = () => localStorage.getItem('bingo-organizer-access-token');
const hasOrganizerSession = () => Boolean(adminAuthToken());
async function ensureAdminReady() { const [auth, spotify] = await Promise.all([api('/api/auth/me'), api('/api/spotify/status')]); return Boolean(auth.authenticated && spotify.authenticated); }
async function restoreOAuthSession() { const fragment = new URLSearchParams(location.hash.replace(/^#/, '')); const token = fragment.get('access_token'); if (!token || !isAdminEntry) return; localStorage.setItem('bingo-organizer-access-token', token); history.replaceState({}, document.title, `${location.pathname}${location.search}`); }
function authClient(config) { if (!config.configured || !window.supabase?.createClient) throw new Error('L\'autenticació no està configurada'); return window.supabase.createClient(config.url, config.publishableKey, { auth: { flowType: 'implicit', persistSession: false } }); }
function authErrorMessage(error) { const m = String(error?.message || ''); if (/invalid login credentials/i.test(m)) return 'Correu o contrasenya incorrectes'; if (/already registered/i.test(m)) return 'Aquest correu ja està registrat'; if (/email not confirmed/i.test(m)) return 'Cal confirmar el correu abans d\'entrar'; if (/password/i.test(m) && /(least|short|weak)/i.test(m)) return 'La contrasenya és massa feble (mínim 6 caràcters)'; if (/valid email|invalid.*email/i.test(m)) return 'El correu no és vàlid'; return m || 'Error d\'autenticació'; }
async function signInWithEmail(email, password) { await ensureSupabaseLib(); const client = authClient(await api('/api/auth/config')); const { data, error } = await client.auth.signInWithPassword({ email, password }); if (error) throw new Error(authErrorMessage(error)); localStorage.setItem('bingo-organizer-access-token', data.session.access_token); return { confirmed: true }; }
async function signUpWithEmail(email, password) { await ensureSupabaseLib(); const client = authClient(await api('/api/auth/config')); const { data, error } = await client.auth.signUp({ email, password }); if (error) throw new Error(authErrorMessage(error)); if (!data.session) return { confirmed: false }; localStorage.setItem('bingo-organizer-access-token', data.session.access_token); return { confirmed: true }; }
async function signInWithGoogle() { await ensureSupabaseLib(); const config = await api('/api/auth/config'); if (!config.configured || !window.supabase?.createClient) throw new Error('Google Auth no està configurat'); const client = window.supabase.createClient(config.url, config.publishableKey, { auth: { flowType: 'implicit', persistSession: false } }); const result = await client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${location.origin}${adminUrl()}` } }); if (result.error) throw result.error; }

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
  const loginWasPending = sessionStorage.getItem('pending-login-flow') === '1';
  let homeLoadError = '';
  try { [spotify, auth] = await Promise.all([api('/api/spotify/status'), api('/api/auth/me')]); } catch { if (loginWasPending) homeLoadError = 'No s’ha pogut validar la sessió. Torna-ho a provar.'; }
  try { playlists = spotify.authenticated ? await api('/api/spotify/playlists') : []; } catch { playlists = []; }
  let openGames = [];
  try { openGames = auth.authenticated ? (await api('/api/games')).games || [] : []; } catch { openGames = []; }
  const formatDate = ms => new Date(ms).toLocaleString('ca-ES', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const openGamesHtml = () => openGames.length ? `<section class="open-games" id="open-games"><h2>Partides obertes</h2>${openGames.map(item => `<article class="open-game"><div><strong>${item.gameType === 'karaoke' ? 'Karaoke · ' : ''}Sala ${esc(item.id)}</strong><small>${esc(formatDate(item.createdAt))}</small><span>${esc(item.playerCount)} jugadors · ${esc(item.drawnCount)} cançons reproduïdes</span></div><div class="open-game-actions"><button class="button primary" type="button" data-recover="${esc(item.id)}" data-status="${esc(item.status)}">Recuperar</button><button class="button secondary" type="button" data-close="${esc(item.id)}">Tancar</button></div></article>`).join('')}</section>` : '';
  const homeActionLabel = () => spotify.authenticated ? 'Nova Partida' : (spotify.configured ? 'Connecta Spotify' : 'Configura Spotify');
  const topbar = document.querySelector('#site-topbar');
  const userName = auth.authenticated ? (auth.user?.displayName || auth.user?.email || 'Usuari') : 'Convidat';
  const renderTopbar = () => { const name = auth.authenticated ? (auth.user?.displayName || auth.user?.email || 'Usuari') : 'Convidat'; if (topbar) topbar.innerHTML = `<a class="home-brand" href="${homeUrl}"><img src="/imgs/bingo_logo_icon.png" alt="Bingo Musical" /><span>Bingo <em>Musical</em></span></a><div class="topbar-user"><span class="session-state ${auth.authenticated ? 'is-connected' : ''}"><i></i>${auth.authenticated ? 'Connectat' : 'No connectat'}</span><strong title="${esc(name)}">${esc(name)}</strong>${auth.authenticated && isAdminPc ? '<a class="settings-top" href="/settings" aria-label="Settings" title="Settings">⚙</a>' : ''}<button class="spotify-top ${spotify.authenticated ? 'is-connected' : ''}" id="spotify-top" type="button"><svg class="spotify-symbol" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M7 10.1c3.6-1 6.9-.7 10 .8M7.8 13c2.8-.7 5.4-.5 7.9.6M9 15.6c2-.4 3.8-.2 5.5.5" fill="none" stroke="#15161a" stroke-linecap="round" stroke-width="1.5"/></svg><span>Reconnecta</span></button>${auth.authenticated ? '<button class="topbar-logout" id="topbar-logout" type="button" aria-label="Tanca la sessió">Tanca sessió</button>' : ''}</div>`; document.querySelector('#topbar-logout')?.addEventListener('click', () => { localStorage.removeItem('bingo-organizer-access-token'); sessionStorage.removeItem('pending-login-flow'); location.reload(); }); };
  renderTopbar();
  const authPanel = auth.authenticated
    ? `<div class="panel auth-panel"><strong>Sessió d’organitzador activa</strong><span>${esc(auth.user.displayName || auth.user.email)}</span><button class="button secondary" id="logout-organizer">Tancar sessió</button></div>`
    : '';
  const homeLinks = await homeLinksHtml();
  const homeErrorHtml = homeLoadError ? `${esc(homeLoadError)} <button class="button secondary small-button" id="home-retry" type="button">Reintenta</button>` : '';
  app.innerHTML = `<main class="home-page"><div class="home-main"><section class="home-hero"><img class="home-logo" src="/imgs/bingo_logo.png" alt="Bingo Musical" /><div class="home-actions">${auth.authenticated ? '' : '<button class="button home-action email-login" id="email-login" type="button">Login</button>'}<button class="button home-action ${auth.authenticated ? '' : 'google-login'}" id="home-action" type="button">${!auth.authenticated ? `${googleLogo}<span>Login amb Google</span>` : homeActionLabel()}</button><button class="button home-action home-karaoke" id="home-karaoke" type="button" ${auth.authenticated ? '' : 'hidden'}>Karaoke</button></div><dialog class="login-dialog" id="login-dialog"><form id="login-form" novalidate><h2>Login</h2><label>Correu<input type="email" id="login-email" autocomplete="email" inputmode="email" required /></label><label>Contrasenya<input type="password" id="login-password" autocomplete="current-password" required /></label><small class="login-message" id="login-message" role="alert"></small><div class="login-buttons"><button class="button secondary" type="button" id="login-cancel">Cancel·la</button><button class="button secondary" type="button" id="login-signup">Sign up</button><button class="button" type="submit" id="login-ok">OK</button></div></form></dialog><small class="home-auth-status" id="home-auth-status" role="alert">${homeErrorHtml}</small></section><aside class="home-side">${homeLinks}${openGamesHtml()}</aside></div><div class="home-secondary" id="home-secondary"><section class="home-step-panel ${auth.authenticated ? '' : 'is-current'}" id="login-step">${authPanel}</section><section class="home-step-panel" id="spotify-step"></section></div></main>`;
  document.querySelector('#home-retry')?.addEventListener('click', () => location.reload());
  const secondary = document.querySelector('#home-secondary');
  const startGoogleLogin = async () => {
    const status = document.querySelector('#home-auth-status'); const button = document.querySelector('#home-action');
    if (status) status.textContent = '';
    sessionStorage.setItem('pending-login-flow', '1');
    if (button) button.disabled = true;
    showLoading('Iniciant sessió amb Google...');
    try { await signInWithGoogle(); } catch (error) { sessionStorage.removeItem('pending-login-flow'); hideLoading(); if (button) button.disabled = false; if (status) status.textContent = error.message; else alert(error.message); }
  };
  const loginDialog = document.querySelector('#login-dialog');
  if (loginDialog) {
    const emailInput = loginDialog.querySelector('#login-email'); const passInput = loginDialog.querySelector('#login-password'); const message = loginDialog.querySelector('#login-message'); const buttons = loginDialog.querySelectorAll('button');
    const closeLogin = () => { loginDialog.close(); emailInput.value = ''; passInput.value = ''; message.textContent = ''; };
    const submitLogin = async mode => {
      const email = emailInput.value.trim(); const password = passInput.value;
      if (!email || !password) { message.textContent = 'Cal omplir el correu i la contrasenya'; return; }
      message.textContent = ''; buttons.forEach(b => { b.disabled = true; }); showLoading(mode === 'signup' ? 'Creant el compte...' : 'Iniciant sessió...');
      try {
        const result = mode === 'signup' ? await signUpWithEmail(email, password) : await signInWithEmail(email, password);
        if (!result.confirmed) { hideLoading(); message.textContent = 'Compte creat. Revisa el correu per confirmar-lo abans d\'entrar.'; return; }
        sessionStorage.setItem('pending-login-flow', '1'); location.reload();
      } catch (error) { hideLoading(); message.textContent = error.message; } finally { buttons.forEach(b => { b.disabled = false; }); }
    };
    document.querySelector('#email-login')?.addEventListener('click', () => { message.textContent = ''; loginDialog.showModal(); emailInput.focus(); });
    loginDialog.querySelector('#login-cancel').addEventListener('click', closeLogin);
    loginDialog.addEventListener('cancel', () => { emailInput.value = ''; passInput.value = ''; message.textContent = ''; });
    loginDialog.querySelector('#login-signup').addEventListener('click', () => submitLogin('signup'));
    loginDialog.querySelector('#login-form').addEventListener('submit', event => { event.preventDefault(); submitLogin('login'); });
    if (params.get('login') === '1' && !auth.authenticated) loginDialog.showModal();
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
  const refreshState = async () => { try { [spotify, auth] = await Promise.all([api('/api/spotify/status'), api('/api/auth/me')]); } catch {} renderTopbar(); bindSpotifyTop(); const homeAction = document.querySelector('#home-action'); if (homeAction && auth.authenticated) homeAction.textContent = homeActionLabel(); const karaokeButton = document.querySelector('#home-karaoke'); if (karaokeButton) karaokeButton.hidden = !auth.authenticated; renderSpotifyStep(); };
  document.querySelector('#home-karaoke').addEventListener('click', () => { if (!auth.authenticated) return startGoogleLogin(); if (!spotify.authenticated) return setStep('spotify'); startKaraoke().catch(error => alert(error.message)); });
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

registerAuth({ token: adminAuthToken, hasOrganizerSession, ensureAdminReady });
export { authLoadingEnabled, restoreOAuthSession, home };
