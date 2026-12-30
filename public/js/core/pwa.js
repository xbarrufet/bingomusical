// Títol, manifest i service worker segons l'entrada oberta.
import { homeUrl, isAdminMobile, isAdminPc, isPlayerEntry, isSmartTvEntry } from '/js/core/env.js';

// Suggeriment (no redirecció, per no trencar OAuth ni enllaços): en una pantalla petita, oferir l'entrada mòbil.
function suggestAdminMobile() {
  if (!isAdminPc || !window.matchMedia('(max-width: 760px)').matches || sessionStorage.getItem('admin-mobile-hint-dismissed')) return;
  const bar = document.createElement('div');
  bar.className = 'mobile-hint';
  bar.innerHTML = `<span>Estàs al mòbil? Fes servir la versió pensada per a pantalla petita.</span><a class="button primary" href="/admin/mobile${location.search}">Obrir versió mòbil</a><button type="button" class="button secondary" aria-label="Tanca">✕</button>`;
  bar.querySelector('button').addEventListener('click', () => { sessionStorage.setItem('admin-mobile-hint-dismissed', '1'); bar.remove(); });
  document.querySelector('#site-topbar')?.after(bar);
}

export function setupPwa() {
  if (isSmartTvEntry) { document.title = 'Bingo Musical TV'; document.body.dataset.entry = 'smarttv'; return; }
  const player = isPlayerEntry;
  document.title = player ? 'Bingo Musical Player' : isAdminMobile ? 'Bingo Musical Admin Mòbil' : 'Bingo Musical Admin';
  document.body.dataset.entry = player ? 'player' : 'admin';
  suggestAdminMobile();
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
