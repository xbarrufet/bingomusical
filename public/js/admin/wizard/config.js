// Valors per defecte, validació del formulari i dades de la petició de creació. Sense DOM: es pot provar sol.
import { isDiscovery, isHitster } from '/js/admin/wizard/state.js';

export const LYRICS_MODES = [
  ['always', 'Sempre'],
  ['after-reveal', 'En revelar']
];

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
  w.playlistDisplay = { ...discovery.playlistDisplay };
  w.config = {
    rows: String(rows),
    columns: String(columns),
    numbersPerRow: String(numbersPerRow),
    difficulty: hitster.difficulty,
    songSeconds: String(hitster.songSeconds),
    lyrics: !bingo.lyrics || bingo.lyrics === 'off' ? 'after-reveal' : bingo.lyrics,
    lyricsOn: bingo.lyrics !== 'off',
    songLimitEnabled: discovery.defaults.songLimitEnabled ?? true,
    songLimit: String(discovery.defaults.songLimit ?? 90)
  };
}

export const numericConfig = w => ({
  rows: parse(w.config.rows),
  columns: parse(w.config.columns),
  numbersPerRow: parse(w.config.numbersPerRow)
});

export const hasRoundSeconds = w => String(w.config.roundSeconds ?? '').trim() !== '';

function roundSecondsErrors(w) {
  if (isHitster(w) || !hasRoundSeconds(w)) return {};
  const seconds = parse(w.config.roundSeconds);
  return Number.isInteger(seconds) && seconds >= 1 && seconds <= 600 ? {} : { roundSeconds: 'Introdueix un enter entre 1 i 600 segons' };
}

function discoveryErrors(w) {
  const songLimit = parse(w.config.songLimit);
  const invalidLimit = w.config.songLimitEnabled && (!Number.isInteger(songLimit) || songLimit < 1);
  return { ...(invalidLimit ? { songLimit: 'Introdueix un enter d’1 o més' } : {}), ...roundSecondsErrors(w) };
}

function hitsterErrors(w) {
  const seconds = parse(w.config.songSeconds);
  const invalid = !['basic', 'expert'].includes(w.config.difficulty) || !Number.isInteger(seconds) || seconds < 1 || seconds > 600;
  return invalid ? { songSeconds: 'Introdueix una dificultat vàlida i una durada entre 1 i 600 segons' } : {};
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
  return errors;
}

// Errors del formulari del pas 1, per camp; objecte buit si és vàlid.
export function configErrors(w) {
  if (isDiscovery(w)) return discoveryErrors(w);
  if (isHitster(w)) return hitsterErrors(w);
  return bingoErrors(w);
}

// Motiu pel qual una playlist no serveix per a la configuració actual, o cadena buida.
export function playlistIssue(w, item) {
  if (isDiscovery(w)) return '';
  const { rows, columns, numbersPerRow } = numericConfig(w);
  const count = Number(item.songCount) || 0;
  if (count < columns) return `Necessita almenys ${columns} cançons (una per columna)`;
  if (count < rows * numbersPerRow) return `Necessita almenys ${rows * numbersPerRow} cançons per al cartró`;
  return '';
}

// Configuració que s'envia al servidor en crear la partida amb una playlist.
export function playlistGameConfig(w) {
  return {
    ...(isDiscovery(w) ? { songLimitEnabled: w.config.songLimitEnabled, songLimit: parse(w.config.songLimit) } : numericConfig(w)),
    ...(!isHitster(w) && hasRoundSeconds(w) ? { songSeconds: parse(w.config.roundSeconds) } : {}),
    lyrics: w.config.lyricsOn ? w.config.lyrics : 'off'
  };
}
