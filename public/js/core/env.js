// Entorn del navegador: quina entrada s'ha obert (admin PC/mòbil, player, Smart TV) i les URLs base.
export const app = document.querySelector('#app');

export const params = new URLSearchParams(location.search);

export const room = params.get('room');

export const pathname = location.pathname.replace(/\/+$/, '') || '/';

const hostname = location.hostname.toLowerCase();

export const isPlayerEntry = hostname.startsWith('player.') || pathname === '/player' || pathname.startsWith('/player/');

export const isSmartTvEntry = pathname === '/smarttv' || pathname.startsWith('/smarttv/');

export const isAdminEntry = !isPlayerEntry && !isSmartTvEntry;

export const isAdminMobile = isAdminEntry && (pathname === '/admin/mobile' || pathname.startsWith('/admin/mobile/'));

export const isAdminPc = isAdminEntry && !isAdminMobile;

const adminBase = isAdminMobile ? '/admin/mobile' : '/';

export const adminUrl = (query = '') => `${adminBase}${query}`;

export const homeUrl = isPlayerEntry ? '/player' : adminUrl();
