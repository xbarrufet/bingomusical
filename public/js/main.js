// Arrencada: tria la vista segons la ruta i els paràmetres de la URL.
import { authLoadingEnabled, restoreOAuthSession, home } from '/admin-home.js';
import { api } from '/js/core/api.js';
import { hostView } from '/js/admin/host.js';
import { carreraHomeView } from '/js/admin/carrera.js';
import { settingsHitsView, settingsView } from '/js/admin/settings.js';
import { wizardView } from '/js/admin/wizard.js';
import { hideLoading, showLoading } from '/js/core/dom.js';
import { app, homeUrl, isAdminEntry, isAdminPc, isPlayerEntry, isSmartTvEntry, params, pathname, room } from '/js/core/env.js';
import { esc } from '/js/core/format.js';
import { setupPwa } from '/js/core/pwa.js';
import { poll } from '/js/core/state.js';
import { mobileView, playerHome } from '/js/player/mobile.js';
import { songListView } from '/js/player/song-panel.js';
import { screenView } from '/js/screen/screen.js';
import { smartTvView } from '/js/screen/smarttv.js';

const pendingLoginFlow = isAdminEntry && authLoadingEnabled && (sessionStorage.getItem('pending-login-flow') === '1' || /(?:^|&)access_token=/.test(location.hash.replace(/^#/, '')));

(async function start() {
  try {
    if (pendingLoginFlow) showLoading(location.hash ? 'Validant la sessió...' : 'Carregant la sessió...');
    if (poll.timer) clearInterval(poll.timer);
    setupPwa();
    await restoreOAuthSession();
    if (isSmartTvEntry) await smartTvView();
    else if (isPlayerEntry) { if (room && await songListView(room)) return; if (room) await mobileView(room); else await playerHome(); }
    else if (isAdminPc && pathname === '/settings') await settingsView();
    else if (isAdminPc && pathname === '/admin/carrera') {
      const organizer = await api('/api/auth/me');
      if (!organizer.authenticated) await home();
      else await carreraHomeView();
    }
    // `/settings/music` era l'adreça antiga del catàleg de Hits: pot estar en favorits i redirigeix a la nova.
    else if (isAdminPc && (pathname === '/settings/hits' || pathname === '/settings/music')) {
      if (pathname === '/settings/music') history.replaceState(null, '', `/settings/hits${location.search}${location.hash}`);
      await settingsHitsView();
    }
    else if (params.get('screen')) await screenView(params.get('screen'));
    else if (params.get('admin') || params.get('host')) await hostView(params.get('admin') || params.get('host'));
    else if (params.get('setup')) await wizardView(params.get('setup'));
    else if (params.get('new')) await wizardView();
    else await home();
  } catch (error) {
    sessionStorage.removeItem('pending-login-flow');
    app.innerHTML = `<main><div class="panel"><h2>No s’ha pogut obrir la partida</h2><p class="sub">${esc(error.message)}</p><a class="button primary" href="${homeUrl}" style="display:inline-block;text-decoration:none">Tornar a l’inici</a></div></main>`;
  } finally {
    if (pendingLoginFlow) { sessionStorage.removeItem('pending-login-flow'); hideLoading(); }
  }
})();
