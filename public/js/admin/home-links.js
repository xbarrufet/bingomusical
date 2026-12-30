// Accessos de la pantalla d'inici i connexió amb Spotify.
import { api } from '/js/core/api.js';
import { loadScript } from '/js/core/dom.js';
import { isAdminPc } from '/js/core/env.js';
import { esc } from '/js/core/format.js';

// Accessos de la pantalla d'inici del PC: QR + URL de l'admin mòbil i dels jugadors, i només la URL de la Smart TV.
// Buit si no s'aplica (entrada mòbil) o no es pot generar.
export async function homeLinksHtml() {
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

export async function connectSpotify(returnTo = '/') { const result = await api('/api/spotify/login', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ returnTo }) }); location.href = result.url; }
