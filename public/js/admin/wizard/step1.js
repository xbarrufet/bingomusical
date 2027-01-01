// Pas 1: tria del joc i configuració.
import { homeUrl } from '/js/core/env.js';
import { esc } from '/js/core/format.js';
import { LYRICS_MODES, configErrors, numericConfig } from '/js/admin/wizard/config.js';
import { isDiscovery, isHitster, isHitsterCustom } from '/js/admin/wizard/state.js';
import { ensurePlaylists } from '/js/admin/wizard/step2.js';
import { frame, showFieldError } from '/js/admin/wizard/ui.js';

const GROUPS = [
  { id: 'bingo', label: 'Bingo', image: '/icons/bola_bingo_small.png' },
  { id: 'hitster', label: 'Hitster', image: '/icons/grid_hitster_small.png' }
];
const VARIANTS = {
  bingo: [
    ['bingo', 'Cartró digital'],
    ['discovery', 'Sense cartrons']
  ],
  hitster: [
    ['hitster-bso', 'BSO'],
    ['hitster-custom', 'Hits']
  ]
};
const BINGO_FIELDS = [
  { key: 'rows', label: 'Files', values: [2, 3, 4, 5] },
  { key: 'columns', label: 'Columnes', values: [5, 6, 7, 8, 9] },
  { key: 'numbersPerRow', label: 'Caselles amb cançó per fila', values: [5, 6, 7, 8, 9] }
];

const hiddenIf = condition => (condition ? 'hidden' : '');
const checkedIf = condition => (condition ? 'checked' : '');
const selectedIf = condition => (condition ? 'selected' : '');

function gameChoiceHtml(w) {
  const groups = GROUPS.map(
    item =>
      `<button type="button" class="wizard-game ${selectedIf(w.gameGroup === item.id)}" data-group="${item.id}" aria-pressed="${w.gameGroup === item.id}"><img src="${item.image}" alt="" /><strong>${item.label}</strong></button>`
  ).join('');
  const variants = VARIANTS[w.gameGroup]
    .map(
      ([id, label]) =>
        `<button type="button" class="wizard-variant ${selectedIf(w.gameType === id)}" data-variant="${id}" aria-pressed="${w.gameType === id}">${label}</button>`
    )
    .join('');
  return `<h2>Quin joc vols jugar?</h2><div class="wizard-games" role="group" aria-label="Tria un joc">${groups}</div><div class="wizard-variant-wrap"><h3 id="wizard-variant-title">Quina opció de ${
    w.gameGroup === 'bingo' ? 'Bingo' : 'Hitster'
  } vols?</h3><div class="wizard-variants" role="group" aria-labelledby="wizard-variant-title">${variants}</div></div>`;
}

const discoveryConfigHtml = w =>
  `<div id="discovery-config" ${hiddenIf(!isDiscovery(w))}><h2 class="wizard-subtitle">Configuració de Descobriment</h2><div class="wizard-discovery-limit"><label class="wizard-check"><input type="checkbox" id="cfg-songLimitEnabled" ${checkedIf(
    w.config.songLimitEnabled
  )} /><span>Limitar el nombre de cançons</span></label><label class="wizard-field wizard-discovery-song-limit" id="discovery-song-limit" ${hiddenIf(
    !w.config.songLimitEnabled
  )}><span>Nombre de cançons</span><input type="number" inputmode="numeric" min="1" step="1" id="cfg-songLimit" value="${esc(w.config.songLimit)}" ${
    w.config.songLimitEnabled ? '' : 'disabled'
  } /><small class="wizard-error" id="err-songLimit" role="alert"></small></label></div></div>`;

function bingoConfigHtml(w) {
  const fields = BINGO_FIELDS.map(({ key, label, values }) => {
    const options = values.map(value => `<option value="${value}" ${selectedIf(Number(w.config[key]) === value)}>${value}</option>`).join('');
    return `<label class="wizard-field"><span>${label}</span><select id="cfg-${key}" data-config="${key}">${options}</select><small class="wizard-error" id="err-${key}" role="alert"></small></label>`;
  }).join('');
  return `<div id="bingo-config" ${hiddenIf(isDiscovery(w) || isHitster(w))}><h2 class="wizard-subtitle">Configuració del Bingo</h2><div class="wizard-fields">${fields}</div></div>`;
}

const hitsterConfigHtml = w =>
  `<div id="hitster-config" ${hiddenIf(!isHitster(w))}><h2 class="wizard-subtitle">Configuració de ${
    isHitsterCustom(w) ? 'Hits' : 'Hitster BSO'
  }</h2><div class="wizard-fields"><label class="wizard-field"><span>Dificultat</span><select id="cfg-difficulty"><option value="basic" ${selectedIf(
    w.config.difficulty === 'basic'
  )}>Basic</option><option value="expert" ${selectedIf(
    w.config.difficulty === 'expert'
  )}>Expert</option></select></label><label class="wizard-field"><span>Segons de cançó</span><input type="number" inputmode="numeric" min="1" max="600" step="1" id="cfg-songSeconds" value="${esc(
    w.config.songSeconds
  )}" /><small class="wizard-error" id="err-songSeconds" role="alert"></small></label></div></div>`;

const roundSecondsHtml = w =>
  `<div id="round-seconds-config" ${hiddenIf(isHitster(w))}><label class="wizard-field"><span>Temps per cançó (segons, opcional)</span><input type="number" inputmode="numeric" min="1" max="600" step="1" id="cfg-roundSeconds" placeholder="Sense temps" value="${esc(
    w.config.roundSeconds ?? ''
  )}" /><small class="wizard-error" id="err-roundSeconds" role="alert"></small></label></div>`;

function lyricsConfigHtml(w) {
  const radios = LYRICS_MODES.map(
    ([value, label]) =>
      `<label><input type="radio" name="cfg-lyrics" value="${value}" ${checkedIf(value === w.config.lyrics)} /><span>${label}</span></label>`
  ).join('');
  return `<div id="lyrics-config" ${hiddenIf(isDiscovery(w) || isHitster(w))}><div class="wizard-lyrics-row"><label class="wizard-lyrics-toggle" for="cfg-lyrics-on"><span>Mostra lletra</span><input type="checkbox" id="cfg-lyrics-on" ${checkedIf(
    w.config.lyricsOn
  )} /></label><fieldset class="wizard-lyrics-timing" id="lyrics-timing" ${hiddenIf(
    !w.config.lyricsOn
  )}><legend>Quan es mostra la lletra?</legend><div class="wizard-lyrics-radios">${radios}</div></fieldset></div></div>`;
}

const step1Html = w =>
  `<section class="panel wizard-panel"><div class="wizard-step-label">Pas 1 · Joc i configuració</div>${gameChoiceHtml(w)}${discoveryConfigHtml(w)}${bingoConfigHtml(
    w
  )}${hitsterConfigHtml(w)}${roundSecondsHtml(w)}${lyricsConfigHtml(w)}<div id="bingo-preview" ${hiddenIf(
    isDiscovery(w) || isHitster(w)
  )}><p class="form-hint" id="wizard-summary"></p></div><div class="wizard-actions"><a class="button secondary" href="${homeUrl}">Cancel·la</a><button class="button primary" id="wizard-next" type="button">Següent</button></div></section>`;

// Pinta els errors de validació i activa o desactiva «Següent».
function refreshValidation(w) {
  const errors = configErrors(w);
  for (const key of ['rows', 'columns', 'numbersPerRow', 'roundSeconds']) showFieldError(key, errors[key]);
  if (isHitster(w)) showFieldError('songSeconds', errors.songSeconds);
  if (isDiscovery(w)) showFieldError('songLimit', errors.songLimit);
  const valid = Object.keys(errors).length === 0;
  if (!isDiscovery(w) && !isHitster(w)) {
    const { rows, numbersPerRow } = numericConfig(w);
    document.querySelector('#wizard-summary').textContent = valid ? `${rows * numbersPerRow} cançons per cartró (${numbersPerRow} per fila).` : '';
  }
  document.querySelector('#wizard-next').disabled = !valid;
}

export function renderStep1(w, nav) {
  frame(w, step1Html(w));
  const refresh = () => refreshValidation(w);
  const on = (selector, type, handler) => document.querySelector(selector).addEventListener(type, handler);
  const onInput = (selector, key) =>
    on(selector, 'input', event => {
      w.config[key] = event.target.value;
      refresh();
    });

  document.querySelectorAll('.wizard-game').forEach(button =>
    button.addEventListener('click', () => {
      w.gameGroup = button.dataset.group;
      w.gameType = w.gameSelections[w.gameGroup];
      nav.step1();
    })
  );
  document.querySelectorAll('.wizard-variant').forEach(button =>
    button.addEventListener('click', () => {
      w.gameType = button.dataset.variant;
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
  document.querySelectorAll('input[name="cfg-lyrics"]').forEach(input =>
    input.addEventListener('change', event => {
      if (event.target.checked) w.config.lyrics = event.target.value;
    })
  );
  on('#cfg-lyrics-on', 'change', event => {
    w.config.lyricsOn = event.target.checked;
    document.querySelector('#lyrics-timing').hidden = !event.target.checked;
  });
  onInput('#cfg-songSeconds', 'songSeconds');
  on('#cfg-songLimitEnabled', 'change', event => {
    w.config.songLimitEnabled = event.target.checked;
    document.querySelector('#cfg-songLimit').disabled = !event.target.checked;
    document.querySelector('#discovery-song-limit').hidden = !event.target.checked;
    refresh();
  });
  onInput('#cfg-roundSeconds', 'roundSeconds');
  onInput('#cfg-songLimit', 'songLimit');
  on('#wizard-next', 'click', async () => {
    if (Object.keys(configErrors(w)).length) return;
    await ensurePlaylists(w);
    w.step = 2;
    nav.step2();
  });
  refresh();
}
