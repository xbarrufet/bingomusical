// Mode simple: sense login ni credencials a la pantalla. Spotify es configura a l'entorn del servidor.
// El servidor el serveix com a /admin-home.js quan BINGO_MODE=simple. Exposa les mateixes globals que modes/supabase.js.
import { connectSpotify, homeLinksHtml } from '/js/admin/home-links.js';
import { api } from '/js/core/api.js';
import { registerAuth } from '/js/core/auth.js';
import { adminUrl, app, homeUrl, isAdminPc, params } from '/js/core/env.js';
import { esc } from '/js/core/format.js';
import { startKaraoke } from '/js/karaoke.js';

const adminAuthToken = () => null;
const authLoadingEnabled = false;
// Mode simple: no hi ha login, així que qualsevol navegador pot ajustar la partida.
const hasOrganizerSession = () => true;
async function restoreOAuthSession() {}
async function ensureAdminReady() { const spotify = await api('/api/spotify/status'); return Boolean(spotify.configured && spotify.authenticated); }

async function home() {
  let spotify = { configured: false, authenticated: false, missing: [] };
  let openGames = [];
  try { spotify = await api('/api/spotify/status'); } catch {}
  try { openGames = (await api('/api/games')).games || []; } catch {}
  const spotifyError = params.get('spotify_error');
  const formatDate = ms => new Date(ms).toLocaleString('ca-ES', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const topbar = document.querySelector('#site-topbar');
  if (topbar) topbar.innerHTML = `<a class="home-brand" href="${homeUrl}"><img src="/imgs/bingo_logo_icon.png" alt="Bingo Musical" /><span>Bingo <em>Musical</em></span></a><div class="topbar-user">${isAdminPc ? '<a class="settings-top" href="/settings" aria-label="Settings" title="Settings">⚙</a>' : ''}<button class="spotify-top ${spotify.authenticated ? 'is-connected' : ''}" id="spotify-top" type="button" ${spotify.configured ? '' : 'disabled'}><svg class="spotify-symbol" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M7 10.1c3.6-1 6.9-.7 10 .8M7.8 13c2.8-.7 5.4-.5 7.9.6M9 15.6c2-.4 3.8-.2 5.5.5" fill="none" stroke="#15161a" stroke-linecap="round" stroke-width="1.5"/></svg><span>${spotify.authenticated ? 'Reconnecta' : 'Connecta'}</span></button></div>`;
  const openGamesHtml = () => openGames.length ? `<section class="open-games" id="open-games"><h2>Partides obertes</h2>${openGames.map(item => `<article class="open-game"><div><strong>${item.gameType === 'karaoke' ? 'Karaoke · ' : ''}Sala ${esc(item.id)}</strong><small>${esc(formatDate(item.createdAt))}</small><span>${esc(item.playerCount)} jugadors · ${esc(item.drawnCount)} cançons reproduïdes</span></div><div class="open-game-actions"><button class="button primary" type="button" data-recover="${esc(item.id)}">Recuperar</button><button class="button secondary" type="button" data-close="${esc(item.id)}">Tancar</button></div></article>`).join('')}</section>` : '';
  const actionLabel = spotify.authenticated ? 'Nova Partida' : 'Connecta Spotify';
  const setupHelp = spotify.configured ? '' : `<div class="panel spotify-setup-guide"><div class="eyebrow">Configura Spotify</div><h3>Falta configuració al servidor</h3><p class="spotify-guide-intro">Defineix aquestes variables a l’entorn (<code>.env</code>) i reinicia el servidor:</p><ul>${(spotify.missing?.length ? spotify.missing : ['SPOTIFY_CLIENT_ID', 'SPOTIFY_CLIENT_SECRET']).map(name => `<li><code>${esc(name)}</code></li>`).join('')}</ul><p class="spotify-guide-intro">A l’app de Spotify Developer, registra aquesta Redirect URI: <code>${esc(spotify.redirectUri || `${location.origin}/api/spotify/callback`)}</code></p></div>`;
  const homeLinks = await homeLinksHtml();
  app.innerHTML = `<main class="home-page"><div class="home-main"><section class="home-hero"><div class="home-kicker">El teu bingo. La teva música.</div><img class="home-logo" src="/imgs/bingo_logo.png" alt="Bingo Musical" /><p class="home-tagline">Crea una sala, connecta Spotify i converteix qualsevol playlist en una nit de joc.</p><div class="home-actions"><button class="button home-action" id="home-action" type="button" ${spotify.configured ? '' : 'disabled'}>${actionLabel}</button><button class="button home-action home-karaoke" id="home-karaoke" type="button" ${spotify.configured ? '' : 'disabled'}>Karaoke</button></div><small class="home-auth-status" id="home-auth-status" role="alert">${spotifyError ? esc(`Spotify ha retornat un error: ${spotifyError}`) : ''}</small></section><aside class="home-side">${homeLinks}${openGamesHtml()}</aside></div><div class="home-secondary is-visible" id="home-secondary">${setupHelp}</div></main>`;
  const connect = async () => { const status = document.querySelector('#home-auth-status'); status.textContent = 'Obrint Spotify...'; try { await connectSpotify(adminUrl()); } catch (error) { status.textContent = error.message; } };
  document.querySelector('#home-karaoke').addEventListener('click', () => { if (!spotify.authenticated) return connect(); startKaraoke().catch(error => alert(error.message)); });
  document.querySelector('#home-action').addEventListener('click', () => { if (!spotify.authenticated) return connect(); location.href = adminUrl('?new=1'); });
  document.querySelector('#spotify-top')?.addEventListener('click', connect);
  const bindOpenGames = () => {
    document.querySelectorAll('[data-recover]').forEach(button => button.addEventListener('click', () => { location.href = adminUrl(`?admin=${encodeURIComponent(button.dataset.recover)}`); }));
    document.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click', async () => {
      if (!confirm(`Vols tancar la partida ${button.dataset.close}? Els jugadors en seran fora i no es podrà recuperar.`)) return;
      button.disabled = true;
      try { await api(`/api/games/${encodeURIComponent(button.dataset.close)}/close`, { method: 'POST' }); openGames = openGames.filter(item => item.id !== button.dataset.close); const section = document.querySelector('#open-games'); if (section) { const holder = document.createElement('div'); holder.innerHTML = openGamesHtml(); section.replaceWith(...holder.childNodes); } bindOpenGames(); } catch (error) { button.disabled = false; alert(error.message); }
    }));
  };
  bindOpenGames();
}

registerAuth({ token: adminAuthToken, hasOrganizerSession, ensureAdminReady });
export { authLoadingEnabled, restoreOAuthSession, home };
