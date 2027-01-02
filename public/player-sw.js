const PLAYER_CACHE = 'bingo-player-shell-v19';
const PLAYER_ASSETS = ['/index.html', '/admin-home.js', '/js/admin/console.js', '/js/admin/carrera.js', '/js/admin/hitster-admin.js', '/js/admin/bso-import.js', '/js/admin/bso-lyrics-review.js', '/js/admin/home-links.js', '/js/admin/organizer-home.js', '/js/admin/track-player.js', '/js/admin/host.js', '/js/admin/settings.js', '/js/admin/wizard.js', '/js/admin/wizard/config.js', '/js/admin/wizard/lyrics-progress.js', '/js/admin/wizard/state.js', '/js/admin/wizard/step1.js', '/js/admin/wizard/step2.js', '/js/admin/wizard/step3.js', '/js/admin/wizard/ui.js', '/js/core/api.js', '/js/core/carrera-presentation.js', '/js/core/realtime.js', '/js/core/auth.js', '/js/core/dom.js', '/js/core/env.js', '/js/core/format.js', '/js/core/games.js', '/js/core/pwa.js', '/js/core/state.js', '/js/device-selector.js', '/js/lyrics-prefetch.js', '/js/main.js', '/js/player/card.js', '/js/player/carrera-input.js', '/js/player/carrera-player.js', '/js/player/hitster-player.js', '/js/player/mobile.js', '/js/player/scan-qr.js', '/js/player/song-panel.js', '/js/screen/adapters/bingo.js', '/js/screen/adapters/carrera.js', '/js/screen/carrera-model.js', '/js/screen/adapters/hitster.js', '/js/screen/lobby.js', '/js/screen/lyrics-zone.js', '/js/screen/played-grid.js', '/js/screen/shell.js', '/js/screen/song-card.js', '/js/screen/pairing.js', '/js/screen/screen.js', '/js/screen/smarttv.js', '/js/screen/tv-controls.js', '/styles.css', '/vendor/jsQR.js', '/player.webmanifest', '/imgs/bingo_logo.png', '/imgs/bingo_background.jpeg', '/imgs/bingo_logo_icon.png', '/icons/player-192.png', '/icons/player-512.png'];

self.addEventListener('install', event => event.waitUntil(caches.open(PLAYER_CACHE).then(cache => cache.addAll(PLAYER_ASSETS)).then(() => self.skipWaiting())));
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('bingo-player-shell-') && key !== PLAYER_CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim())));
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.pathname.startsWith('/api/')) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('/index.html')));
    return;
  }
  event.respondWith(fetch(request).then(response => {
    if (response.ok && url.origin === location.origin) caches.open(PLAYER_CACHE).then(cache => cache.put(request, response.clone()));
    return response;
  }).catch(() => caches.match(request)));
});
