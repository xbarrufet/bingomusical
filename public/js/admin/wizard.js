// Assistent de creació de partida (3 passos). Aquest mòdul només carrega l'estat inicial i encadena els passos;
// cada pas viu a `wizard/` (step1: joc i configuració, step2: font de cançons, step3: sala preparada).
import { api } from '/js/core/api.js';
import { auth } from '/js/core/auth.js';
import { hideLoading, showLoading } from '/js/core/dom.js';
import { adminUrl, homeUrl } from '/js/core/env.js';
import { applyCatalogDefaults } from '/js/admin/wizard/config.js';
import { createWizard } from '/js/admin/wizard/state.js';
import { renderStep1 } from '/js/admin/wizard/step1.js';
import { renderStep2 } from '/js/admin/wizard/step2.js';
import { renderStep3 } from '/js/admin/wizard/step3.js';

export async function wizardView(existingId = '') {
  document.title = 'Nova partida · Bingo Musical';
  const w = createWizard(existingId);
  showLoading('Preparant la partida...');
  try {
    if (existingId) {
      w.game = await api(`/api/games/${existingId}`);
      if (w.game.status === 'playing') {
        location.href = adminUrl(`?admin=${encodeURIComponent(existingId)}`);
        return;
      }
      w.gameId = w.game.id;
    } else {
      if (!(await auth.ensureAdminReady())) {
        location.href = homeUrl;
        return;
      }
      w.catalog = await api('/api/games/catalog');
      applyCatalogDefaults(w);
    }
  } finally {
    hideLoading();
  }

  // Cada pas canvia de pas a través d'aquí perquè no s'importin entre ells.
  const nav = { step1: () => renderStep1(w, nav), step2: () => renderStep2(w, nav), step3: () => renderStep3(w) };
  if (w.step === 3) nav.step3();
  else nav.step1();
}
