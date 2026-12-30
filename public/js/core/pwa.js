// Títol, manifest i service worker segons l'entrada oberta.
import { homeUrl, isAdminMobile, isAdminPc, isPlayerEntry, isSmartTvEntry } from '/js/core/env.js';

export function setupPwa() {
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
