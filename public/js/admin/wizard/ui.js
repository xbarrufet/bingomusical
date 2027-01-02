// Peces visuals i de xarxa comunes als tres passos de l'assistent.
import { homeLogoHtml } from '/js/core/dom.js';
import { app, isAdminPc } from '/js/core/env.js';
import { esc } from '/js/core/format.js';

const STEPS = ['Joc i configuració', 'Font de cançons', 'Inici del joc'];

export const json = body => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

const stepperHtml = w => `<ol class="wizard-steps">${STEPS.map(
  (label, index) =>
    `<li class="${index + 1 === w.step ? 'is-current' : ''} ${index + 1 < w.step ? 'is-done' : ''}"><b>${index + 1}</b><span>${esc(label)}</span></li>`
).join('')}</ol>`;

const tvActionsHtml = () =>
  `<div class="host-actions wizard-host-actions admin-heading-tv-actions">${
    isAdminPc ? '<button class="button secondary" id="launch-tv" type="button">Monitor en aquesta pantalla</button>' : ''
  }<button class="button secondary" id="pair-tv" type="button">Monitor a la SmartTV</button></div>`;

// Marc comú de la pàgina: marca, vincle amb la TV (només al pas 3), indicador de passos i el contingut del pas.
export function frame(w, content) {
  app.innerHTML = `<main class="setup-page wizard-page"><div class="wizard-brand">${homeLogoHtml({ inGame: w.step === 3 })}<h1><span>Nova</span> <em>Partida</em></h1></div>${
    w.step === 3 ? tvActionsHtml() : ''
  }${stepperHtml(w)}${content}</main>`;
}

// Mostra el text d'error d'un camp i el marca com a invàlid.
export function showFieldError(key, message) {
  document.querySelector(`#cfg-${key}`)?.classList.toggle('is-invalid', Boolean(message));
  const error = document.querySelector(`#err-${key}`);
  if (error) error.textContent = message || '';
}
