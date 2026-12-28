const { bingoNumColumns, bingoNumRows, bingoNumbersPerRow, bingoLimits, minimumPlaylistSongs, maximumPlaylistSongs } = require('./config');

const LYRICS_MODES = ['off', 'after-reveal', 'always'];
const DEFAULT_LYRICS_MODE = 'after-reveal';

function toInteger(value) {
  if (typeof value === 'number') return Number.isInteger(value) ? value : NaN;
  if (typeof value === 'string' && /^\s*\d+\s*$/.test(value)) return Number.parseInt(value, 10);
  return NaN;
}

function bingoDefaults() {
  const columns = Math.min(Math.max(bingoNumColumns(), bingoLimits.columns.min), bingoLimits.columns.max);
  const rows = Math.min(Math.max(bingoNumRows(), bingoLimits.rows.min), bingoLimits.rows.max);
  return { rows, columns, numbersPerRow: Math.min(bingoNumbersPerRow(), columns), lyrics: DEFAULT_LYRICS_MODE };
}

// Completa amb valors per defecte els camps que falten; no valida.
function bingoNormalize(input) {
  const defaults = bingoDefaults();
  const source = input && typeof input === 'object' ? input : {};
  const pick = key => (source[key] === undefined || source[key] === null || source[key] === '') ? defaults[key] : toInteger(source[key]);
  const lyrics = source.lyrics === undefined || source.lyrics === null || source.lyrics === '' ? defaults.lyrics : source.lyrics;
  return { rows: pick('rows'), columns: pick('columns'), numbersPerRow: pick('numbersPerRow'), lyrics };
}

// Retorna una llista d'errors { field, message }; buida si la configuració és vàlida.
function bingoValidate(config, { songCount } = {}) {
  const errors = [];
  const { rows, columns, numbersPerRow } = config;
  if (!LYRICS_MODES.includes(config.lyrics)) errors.push({ field: 'lyrics', message: 'El mode de lletra ha de ser off, after-reveal o always' });
  const { rows: rowLimits, columns: columnLimits } = bingoLimits;
  if (!Number.isInteger(rows) || rows < rowLimits.min || rows > rowLimits.max) errors.push({ field: 'rows', message: `Les files han de ser un enter entre ${rowLimits.min} i ${rowLimits.max}` });
  if (!Number.isInteger(columns) || columns < columnLimits.min || columns > columnLimits.max) errors.push({ field: 'columns', message: `Les columnes han de ser un enter entre ${columnLimits.min} i ${columnLimits.max}` });
  if (!Number.isInteger(numbersPerRow) || numbersPerRow < 1) errors.push({ field: 'numbersPerRow', message: 'Les caselles per fila han de ser un enter d’1 o més' });
  if (errors.length) return errors;
  if (numbersPerRow > columns) errors.push({ field: 'numbersPerRow', message: `Les caselles per fila no poden superar les columnes (${columns})` });
  else if (rows * numbersPerRow < columns) errors.push({ field: 'numbersPerRow', message: `El cartró (${rows * numbersPerRow} cançons) no cobreix les ${columns} columnes` });
  if (!errors.length && songCount) {
    if (columns > songCount) errors.push({ field: 'playlist', message: `La playlist necessita almenys ${columns} cançons per omplir les columnes` });
    else if (rows * numbersPerRow > songCount) errors.push({ field: 'playlist', message: `La playlist necessita almenys ${rows * numbersPerRow} cançons per a un cartró` });
  }
  return errors;
}

// Comprovació addicional un cop la configuració i la mida de la playlist són vàlides: es pot generar un cartró?
function bingoValidateSetup(config, { songCount } = {}) {
  const { cardPattern } = require('./game'); // lazy: game.js depèn d'aquest catàleg
  const capacities = Array.from({ length: config.columns }, (_, column) => Math.floor(songCount / config.columns) + (column < songCount % config.columns ? 1 : 0));
  try { cardPattern(capacities, config.rows, config.numbersPerRow); } catch { return [{ field: 'numbersPerRow', message: 'Amb aquesta combinació de files, columnes i caselles per fila no es pot generar un cartró vàlid' }]; }
  return [];
}

const games = {
  bingo: { id: 'bingo', name: 'Bingo', description: 'Cartrons amb cançons: marca les que van sonant.', available: true, defaults: bingoDefaults, normalizeConfig: bingoNormalize, validate: bingoValidate, validateSetup: bingoValidateSetup },
  hitster: { id: 'hitster', name: 'Hitster', description: 'Ordena les cançons per any de publicació.', available: false, defaults: () => ({}), normalizeConfig: () => ({}), validate: () => [{ field: 'gameType', message: 'El Hitster encara no està disponible' }] }
};

function getGame(id) { return games[String(id || 'bingo')] || null; }
function publicCatalog() {
  return {
    games: Object.values(games).map(({ id, name, description, available, defaults }) => ({ id, name, description, available, defaults: defaults() })),
    limits: { bingo: bingoLimits },
    playlistSongs: { min: minimumPlaylistSongs(), max: maximumPlaylistSongs() }
  };
}
function configForGame(game) { const definition = getGame(game?.gameType) || games.bingo; return definition.normalizeConfig(game?.config); }
function minimumSongsForConfig(config) { return Math.max(config.columns, config.rows * config.numbersPerRow); }

module.exports = { getGame, publicCatalog, configForGame, minimumSongsForConfig, bingoDefaults };
