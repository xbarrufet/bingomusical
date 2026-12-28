const ADMIN_CACHE = 'bingo-admin-shell-v8';
const ADMIN_ASSETS = ['/index.html', '/app.js', '/karaoke.js', '/lyrics-prefetch.js', '/admin-home.js', '/styles.css', '/admin.webmanifest', '/imgs/bingo_logo.png', '/imgs/bingo_background.jpeg', '/imgs/bingo_logo_icon.png', '/icons/admin-192.png', '/icons/admin-512.png'];

self.addEventListener('install', event => event.waitUntil(caches.open(ADMIN_CACHE).then(cache => cache.addAll(ADMIN_ASSETS)).then(() => self.skipWaiting())));
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('bingo-admin-shell-') && key !== ADMIN_CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim())));
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.pathname.startsWith('/api/')) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('/index.html')));
    return;
  }
  event.respondWith(fetch(request).then(response => {
    if (response.ok && url.origin === location.origin) caches.open(ADMIN_CACHE).then(cache => cache.put(request, response.clone()));
    return response;
  }).catch(() => caches.match(request)));
});
