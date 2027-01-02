// Pas 1: tria del joc i configuració.
import { homeUrl } from '/js/core/env.js';
import { esc } from '/js/core/format.js';
import { configErrors, numericConfig, switchGameGroup } from '/js/admin/wizard/config.js';
import { isCarrera, isDiscovery, isHitster, isHitsterHits } from '/js/admin/wizard/state.js';
import { ensurePlaylists } from '/js/admin/wizard/step2.js';
import { frame, showFieldError } from '/js/admin/wizard/ui.js';

const GROUPS = [
  { id: 'bingo', label: 'Bingo', image: '/icons/bola_bingo_small.png' },
  { id: 'hitster', label: 'Hitster', image: '/icons/grid_hitster_small.png' },
  { id: 'carrera', label: 'Carrera', image: '/icons/crono_small.png' }
];
const VARIANTS = {
  bingo: [
    ['bingo', 'Cartró digital'],
    ['discovery', 'Sense cartrons']
  ],
  hitster: [
    ['hitster-bso', 'BSO'],
    ['hitster-hits', 'Hits']
  ],
  carrera: [
    ['carrera-bso', 'BSO'],
    ['carrera', 'Hits']
  ]
};
const BINGO_FIELDS = [
  { key: 'rows', label: 'Files', values: [2, 3, 4, 5] },
  { key: 'columns', label: 'Columnes', values: [5, 6, 7, 8, 9] },
  { key: 'numbersPerRow', label: 'Cel·les', values: [5, 6, 7, 8, 9] }
];

const hiddenIf = condition => (condition ? 'hidden' : '');
const checkedIf = condition => (condition ? 'checked' : '');
const selectedIf = condition => (condition ? 'selected' : '');

function gameChoiceHtml(w) {
  const groups = GROUPS.map(
    item =>
      `<button type="button" class="wizard-game ${selectedIf(w.gameGroup === item.id)}" data-group="${item.id}" aria-pressed="${w.gameGroup === item.id}">${item.image ? `<img src="${item.image}" alt="" />` : '<span class="wizard-game-mark" aria-hidden="true">C</span>'}<strong>${item.label}</strong></button>`
  ).join('');
  const variants = VARIANTS[w.gameGroup]
    .map(
      ([id, label]) =>
        `<button type="button" class="wizard-variant ${selectedIf(w.gameType === id)}" data-variant="${id}" aria-pressed="${w.gameType === id}">${label}</button>`
    )
    .join('');
  return `<h2>Quin joc vols jugar?</h2><div class="wizard-games" role="group" aria-label="Tria un joc">${groups}</div><div class="wizard-variant-wrap"><h3 id="wizard-variant-title">Quina opció de ${
    GROUPS.find(item => item.id === w.gameGroup)?.label || 'Bingo'
  } vols?</h3><div class="wizard-variants" role="group" aria-labelledby="wizard-variant-title">${variants}</div></div>`;
}

const songLimitRow = w =>
  `<div class="wizard-discovery-limit"><label class="wizard-check"><input type="checkbox" id="cfg-songLimitEnabled" ${checkedIf(
    w.config.songLimitEnabled
  )} /><span>Limitar el nombre de cançons</span></label><label class="wizard-field wizard-field-time wizard-discovery-song-limit" id="discovery-song-limit" ${hiddenIf(
    !w.config.songLimitEnabled
  )}><input type="text" inputmode="numeric" maxlength="3" id="cfg-songLimit" aria-label="Nombre de cançons" value="${esc(w.config.songLimit)}" ${
    w.config.songLimitEnabled ? '' : 'disabled'
  } /><small class="wizard-error" id="err-songLimit" role="alert"></small></label></div>`;

const discoveryConfigHtml = w =>
  `<div id="discovery-config" ${hiddenIf(!isDiscovery(w))}><h2 class="wizard-subtitle">Configuració de Descobriment</h2>${isDiscovery(w) ? `${roundSecondsField(w)}${songLimitRow(w)}` : ''}</div>`;

function bingoConfigHtml(w) {
  if (w.gameType !== 'bingo') return '<div id="bingo-config" hidden></div>';
  const fields = BINGO_FIELDS.map(({ key, label, values }) => {
    const options = values.map(value => `<option value="${value}" ${selectedIf(Number(w.config[key]) === value)}>${value}</option>`).join('');
    return `<label class="wizard-field"><span>${label}</span><select id="cfg-${key}" data-config="${key}">${options}</select><small class="wizard-error" id="err-${key}" role="alert"></small></label>`;
  }).join('');
  return `<div id="bingo-config"><h2 class="wizard-subtitle">Configuració del Bingo</h2><div class="wizard-fields">${fields}</div>${roundSecondsField(w)}${songLimitRow(w)}</div>`;
}

const hitsterConfigHtml = w =>
  `<div id="hitster-config" ${hiddenIf(!isHitster(w))}><h2 class="wizard-subtitle">Configuració de ${
    isHitsterHits(w) ? 'Hits' : 'Hitster BSO'
  }</h2><div class="wizard-fields"><label class="wizard-field"><span>Dificultat</span><select id="cfg-difficulty"><option value="basic" ${selectedIf(
    w.config.difficulty === 'basic'
  )}>Basic</option><option value="expert" ${selectedIf(
    w.config.difficulty === 'expert'
  )}>Expert</option></select></label></div>${roundSecondsField(w)}</div>`;

const carreraConfigHtml = w =>
  `<div id="carrera-config" ${hiddenIf(!isCarrera(w))}><h2 class="wizard-subtitle">Configuració de Carrera</h2><label class="wizard-field carrera-limit-mode"><span>Limitar per</span><select id="cfg-limitMode"><option value="points" ${selectedIf(w.config.limitMode === 'points')}>Punts</option><option value="rounds" ${selectedIf(w.config.limitMode === 'rounds')}>Rondes</option></select></label><label class="wizard-field carrera-limit-value"><span>Límit</span><input type="text" inputmode="numeric" maxlength="3" id="cfg-limit" value="${esc(w.config.limit ?? '')}" /><small class="wizard-error" id="err-limit" role="alert"></small></label><p class="form-hint">La primera resposta correcta suma 10 punts; cada error anterior en resta 3, fins a un mínim d’1 punt.</p></div>`;

const roundSecondsField = w =>
  `<label class="wizard-field wizard-field-time"><span>Temps</span><input type="text" inputmode="numeric" maxlength="3" id="cfg-roundSeconds" placeholder="—" title="Segons per cançó (opcional${isHitster(w) ? `; per defecte ${w.hitsterDefaultSeconds ?? 25}` : ''})" value="${esc(
    w.config.roundSeconds ?? ''
  )}" /><small class="wizard-error" id="err-roundSeconds" role="alert"></small></label>`;

const step1Html = w =>
  `<section class="panel wizard-panel"><div class="wizard-step-label">Pas 1 · Joc i configuració</div>${gameChoiceHtml(w)}${discoveryConfigHtml(w)}${bingoConfigHtml(
    w
  )}${hitsterConfigHtml(w)}${carreraConfigHtml(w)}<div id="bingo-preview" ${hiddenIf(
    isDiscovery(w) || isHitster(w) || isCarrera(w)
  )}><p class="form-hint" id="wizard-summary"></p></div><div class="wizard-actions"><a class="button secondary" href="${homeUrl}">Cancel·la</a><button class="button primary" id="wizard-next" type="button">Següent</button></div></section>`;

// Pinta els errors de validació i activa o desactiva «Següent».
function refreshValidation(w) {
  const errors = configErrors(w);
  for (const key of ['rows', 'columns', 'numbersPerRow', 'roundSeconds']) showFieldError(key, errors[key]);
  showFieldError('limit', errors.limit);
  if (!isHitster(w)) showFieldError('songLimit', errors.songLimit);
  const valid = Object.keys(errors).length === 0;
  if (!isDiscovery(w) && !isHitster(w) && !isCarrera(w)) {
    const { rows, numbersPerRow } = numericConfig(w);
    document.querySelector('#wizard-summary').textContent = valid ? `${rows * numbersPerRow} cançons per cartró (${numbersPerRow} per fila).` : '';
  }
  document.querySelector('#wizard-next').disabled = !valid;
}

export function renderStep1(w, nav) {
  frame(w, step1Html(w));
  const refresh = () => refreshValidation(w);
  // Alguns camps només es pinten per a certs jocs (p. ex. el límit de cançons no existeix a Hitster): si falten, s'ignoren.
  const on = (selector, type, handler) => document.querySelector(selector)?.addEventListener(type, handler);
  const onInput = (selector, key) =>
    on(selector, 'input', event => {
      w.config[key] = event.target.value;
      refresh();
    });

  document.querySelectorAll('.wizard-game').forEach(button =>
    button.addEventListener('click', () => {
      switchGameGroup(w, button.dataset.group);
      w.gameType = w.gameSelections[w.gameGroup];
      nav.step1();
    })
  );
  document.querySelectorAll('.wizard-variant').forEach(button =>
    button.addEventListener('click', () => {
      w.gameType = button.dataset.variant;
      // El límit de cançons ve activat per defecte a Descoberta i desactivat al Bingo amb cartrons.
      if (w.gameType === 'discovery') w.config.songLimitEnabled = w.discoveryLimitDefault ?? true;
      else if (w.gameType === 'bingo') w.config.songLimitEnabled = false;
      w.gameSelections[w.gameGroup] = w.gameType;
      nav.step1();
    })
  );
  document.querySelectorAll('[data-config]').forEach(input =>
    input.addEventListener('change', () => {
      w.config[input.dataset.config] = input.value;
      refresh();
    })
  );
  on('#cfg-difficulty', 'change', event => {
    w.config.difficulty = event.target.value;
    refresh();
  });
  on('#cfg-limitMode', 'change', event => {
    w.config.limitMode = event.target.value;
    refresh();
  });
  on('#cfg-songLimitEnabled', 'change', event => {
    w.config.songLimitEnabled = event.target.checked;
    document.querySelector('#cfg-songLimit').disabled = !event.target.checked;
    document.querySelector('#discovery-song-limit').hidden = !event.target.checked;
    refresh();
  });
  onInput('#cfg-roundSeconds', 'roundSeconds');
  onInput('#cfg-limit', 'limit');
  onInput('#cfg-songLimit', 'songLimit');
  on('#wizard-next', 'click', async () => {
    if (Object.keys(configErrors(w)).length) return;
    await ensurePlaylists(w);
    w.step = 2;
    nav.step2();
  });
  refresh();
}
