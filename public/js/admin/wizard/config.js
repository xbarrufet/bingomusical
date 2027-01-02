// Valors per defecte, validació del formulari i dades de la petició de creació. Sense DOM: es pot provar sol.
import { isCarrera, isDiscovery, isHitster } from '/js/admin/wizard/state.js';

const bounded = (value, min, max, fallback) => {
  const number = Number(value);
  return Number.isInteger(number) ? Math.min(max, Math.max(min, number)) : fallback;
};

export const parse = value => (/^\s*\d+\s*$/.test(String(value)) ? Number.parseInt(value, 10) : NaN);

// Omple la configuració inicial del formulari amb els valors per defecte del catàleg.
export function applyCatalogDefaults(w) {
  const byId = id => w.catalog.games.find(item => item.id === id);
  const bingo = byId('bingo').defaults;
  const discovery = byId('discovery');
  const hitster = byId('hitster-bso')?.defaults || { difficulty: 'basic', songSeconds: 25 };
  const rows = bounded(bingo.rows, 2, 5, 3);
  const columns = bounded(bingo.columns, 5, 9, 9);
  const numbersPerRow = Math.min(bounded(bingo.numbersPerRow, 5, 9, 5), columns);
  w.hitsterDefaultSeconds = hitster.songSeconds;
  // El camp «Temps» és compartit: cada família recorda el seu valor; Hitster surt amb el per defecte.
  w.secondsByFamily = { bingo: '', hitster: String(hitster.songSeconds), carrera: '' };
  w.discoveryLimitDefault = discovery.defaults.songLimitEnabled ?? true;
  w.playlistDisplay = { ...discovery.playlistDisplay };
  w.config = {
    rows: String(rows),
    columns: String(columns),
    numbersPerRow: String(numbersPerRow),
    difficulty: hitster.difficulty,
    songLimitEnabled: false,
    songLimit: String(discovery.defaults.songLimit ?? 90),
    limitMode: 'points',
    limit: '100',
    carreraMode: 'standard',
    roundSeconds: w.secondsByFamily.bingo
  };
}

export const numericConfig = w => ({
  rows: parse(w.config.rows),
  columns: parse(w.config.columns),
  numbersPerRow: parse(w.config.numbersPerRow)
});

export const hasRoundSeconds = w => String(w.config.roundSeconds ?? '').trim() !== '';

function roundSecondsErrors(w) {
  if (!hasRoundSeconds(w)) return {};
  const seconds = parse(w.config.roundSeconds);
  return Number.isInteger(seconds) && seconds >= 1 && seconds <= 600 ? {} : { roundSeconds: 'Introdueix un enter entre 1 i 600 segons' };
}

function songLimitErrors(w, minimum = 1) {
  if (!w.config.songLimitEnabled) return {};
  const songLimit = parse(w.config.songLimit);
  if (!Number.isInteger(songLimit) || songLimit < minimum) return { songLimit: `Introdueix un enter de ${minimum} o més` };
  return {};
}

function discoveryErrors(w) {
  return { ...songLimitErrors(w), ...roundSecondsErrors(w) };
}

function hitsterErrors(w) {
  const errors = roundSecondsErrors(w);
  if (!['basic', 'expert'].includes(w.config.difficulty)) errors.difficulty = 'Tria una dificultat vàlida';
  return errors;
}

function bingoErrors(w) {
  const { rows, columns, numbersPerRow } = numericConfig(w);
  const errors = {};
  if (!Number.isInteger(rows) || rows < 2 || rows > 5) errors.rows = 'Tria entre 2 i 5 files';
  if (!Number.isInteger(columns) || columns < 5 || columns > 9) errors.columns = 'Tria entre 5 i 9 columnes';
  if (!Number.isInteger(numbersPerRow) || numbersPerRow < 5 || numbersPerRow > 9) errors.numbersPerRow = 'Tria entre 5 i 9 caselles per fila';
  Object.assign(errors, roundSecondsErrors(w));
  if (!errors.columns && !errors.numbersPerRow && numbersPerRow > columns) errors.numbersPerRow = `No pot superar les columnes (${columns})`;
  if (!errors.rows && !errors.columns && !errors.numbersPerRow && rows * numbersPerRow < columns)
    errors.numbersPerRow = `El cartró (${rows * numbersPerRow} cançons) no cobreix les ${columns} columnes`;
  if (!errors.columns && !errors.numbersPerRow && !errors.rows)
    Object.assign(errors, songLimitErrors(w, Math.max(columns, rows * numbersPerRow)));
  return errors;
}

// Errors del formulari del pas 1, per camp; objecte buit si és vàlid.
export function configErrors(w) {
  if (isCarrera(w)) {
    const limit = parse(w.config.limit);
    return ['points', 'rounds'].includes(w.config.limitMode) && Number.isInteger(limit) && limit >= 1 && limit <= 999
      ? {}
      : { limit: 'Introdueix un límit entre 1 i 999' };
  }
  if (isDiscovery(w)) return discoveryErrors(w);
  if (isHitster(w)) return hitsterErrors(w);
  return bingoErrors(w);
}

// Motiu pel qual una playlist no serveix per a la configuració actual, o cadena buida.
export function playlistIssue(w, item) {
  if (isCarrera(w)) return '';
  if (isDiscovery(w)) return '';
  const { rows, columns, numbersPerRow } = numericConfig(w);
  const limit = w.config.songLimitEnabled ? parse(w.config.songLimit) : NaN;
  const count = Math.min(Number(item.songCount) || 0, Number.isInteger(limit) ? limit : Infinity);
  if (count < columns) return `Necessita almenys ${columns} cançons (una per columna)`;
  if (count < rows * numbersPerRow) return `Necessita almenys ${rows * numbersPerRow} cançons per al cartró`;
  return '';
}

// Configuració que s'envia al servidor en crear la partida amb una playlist.
export function playlistGameConfig(w) {
  if (isCarrera(w)) return { lyrics: 'after-reveal', limitMode: w.config.limitMode, limit: parse(w.config.limit) };
  return {
    ...(isDiscovery(w) ? {} : numericConfig(w)),
    ...(isHitster(w) ? { difficulty: w.config.difficulty } : {}),
    ...(isHitster(w) ? {} : { songLimitEnabled: Boolean(w.config.songLimitEnabled), ...(w.config.songLimitEnabled ? { songLimit: parse(w.config.songLimit) } : {}) }),
    ...(hasRoundSeconds(w) ? { songSeconds: parse(w.config.roundSeconds) } : {}),
    lyrics: 'after-reveal'
  };
}

// En canviar de família de joc, desa el temps escrit i recupera el de la família nova.
export function switchGameGroup(w, group) {
  if (w.gameGroup === group) return;
  w.secondsByFamily[w.gameGroup] = w.config.roundSeconds ?? '';
  w.gameGroup = group;
  w.config.roundSeconds = w.secondsByFamily[group] ?? '';
}
