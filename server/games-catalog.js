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
  const pick = key => (source[key] === undefined || source[key] === null || source[key] === '' ? defaults[key] : toInteger(source[key]));
  const lyrics = source.lyrics === undefined || source.lyrics === null || source.lyrics === '' ? defaults.lyrics : source.lyrics;
  return { rows: pick('rows'), columns: pick('columns'), numbersPerRow: pick('numbersPerRow'), lyrics };
}

// Retorna una llista d'errors { field, message }; buida si la configuració és vàlida.
function bingoValidate(config, { songCount } = {}) {
  const errors = [];
  const { rows, columns, numbersPerRow } = config;
  if (!LYRICS_MODES.includes(config.lyrics))
    errors.push({ field: 'lyrics', message: 'El mode de lletra ha de ser off, after-reveal o always' });
  const { rows: rowLimits, columns: columnLimits } = bingoLimits;
  if (!Number.isInteger(rows) || rows < rowLimits.min || rows > rowLimits.max)
    errors.push({ field: 'rows', message: `Les files han de ser un enter entre ${rowLimits.min} i ${rowLimits.max}` });
  if (!Number.isInteger(columns) || columns < columnLimits.min || columns > columnLimits.max)
    errors.push({ field: 'columns', message: `Les columnes han de ser un enter entre ${columnLimits.min} i ${columnLimits.max}` });
  if (!Number.isInteger(numbersPerRow) || numbersPerRow < 1)
    errors.push({ field: 'numbersPerRow', message: 'Les caselles per fila han de ser un enter d’1 o més' });
  if (errors.length) return errors;
  if (numbersPerRow > columns)
    errors.push({ field: 'numbersPerRow', message: `Les caselles per fila no poden superar les columnes (${columns})` });
  else if (rows * numbersPerRow < columns)
    errors.push({ field: 'numbersPerRow', message: `El cartró (${rows * numbersPerRow} cançons) no cobreix les ${columns} columnes` });
  if (!errors.length && songCount) {
    if (columns > songCount)
      errors.push({ field: 'playlist', message: `La playlist necessita almenys ${columns} cançons per omplir les columnes` });
    else if (rows * numbersPerRow > songCount)
      errors.push({ field: 'playlist', message: `La playlist necessita almenys ${rows * numbersPerRow} cançons per a un cartró` });
  }
  return errors;
}

// Comprovació addicional un cop la configuració i la mida de la playlist són vàlides: es pot generar un cartró?
function bingoValidateSetup(config, { songCount } = {}) {
  const { cardPattern } = require('./game'); // lazy: game.js depèn d'aquest catàleg
  const capacities = Array.from(
    { length: config.columns },
    (_, column) => Math.floor(songCount / config.columns) + (column < songCount % config.columns ? 1 : 0)
  );
  try {
    cardPattern(capacities, config.rows, config.numbersPerRow);
  } catch {
    return [
      { field: 'numbersPerRow', message: 'Amb aquesta combinació de files, columnes i caselles per fila no es pot generar un cartró vàlid' }
    ];
  }
  return [];
}

// Opció general de visualització de la playlist (compartida entre jocs; cada joc en defineix els valors per defecte).
function playlistDisplayDefaults(definition) {
  return { show: false, onlyDiscovered: false, ...(definition?.playlistDisplay || {}) };
}

// Retorna { value } o { error: { field, message } }. onlyDiscovered només té efecte si show és cert.
function normalizePlaylistDisplay(input, gameType) {
  const defaults = playlistDisplayDefaults(getGame(gameType));
  const source = input && typeof input === 'object' ? input : {};
  const pick = key => (source[key] === undefined || source[key] === null ? defaults[key] : source[key]);
  const show = pick('show');
  const onlyDiscovered = pick('onlyDiscovered');
  if (typeof show !== 'boolean') return { error: { field: 'playlistDisplay.show', message: 'Mostrar playlist ha de ser cert o fals' } };
  if (typeof onlyDiscovered !== 'boolean')
    return { error: { field: 'playlistDisplay.onlyDiscovered', message: 'Mostrar només cançons descobertes ha de ser cert o fals' } };
  return { value: { show, onlyDiscovered: show && onlyDiscovered } };
}

function discoveryNormalize(input) {
  const source = input && typeof input === 'object' ? input : {};
  const lyrics = source.lyrics || DEFAULT_LYRICS_MODE;
  const songLimitEnabled = source.songLimitEnabled === undefined ? false : source.songLimitEnabled;
  const songLimit =
    source.songLimit === undefined || source.songLimit === null || source.songLimit === ''
      ? maximumPlaylistSongs()
      : toInteger(source.songLimit);
  return { lyrics, songLimitEnabled, songLimit };
}
function discoveryValidate(config) {
  const errors = [];
  if (!LYRICS_MODES.includes(config.lyrics))
    errors.push({ field: 'lyrics', message: 'El mode de lletra ha de ser off, after-reveal o always' });
  if (typeof config.songLimitEnabled !== 'boolean')
    errors.push({ field: 'songLimitEnabled', message: 'El límit de cançons ha de ser cert o fals' });
  if (config.songLimitEnabled && (!Number.isInteger(config.songLimit) || config.songLimit < 1))
    errors.push({ field: 'songLimit', message: 'El límit de cançons ha de ser un enter positiu' });
  return errors;
}

const HITSTER_COLORS = ['green', 'pink', 'purple', 'yellow', 'blue'];
const HITSTER_DIFFICULTIES = ['basic', 'expert'];
const HITSTER_DEFAULT_SONG_SECONDS = 25;

function hitsterDefaults() {
  return { difficulty: 'basic', songSeconds: HITSTER_DEFAULT_SONG_SECONDS };
}
function hitsterNormalize(input) {
  const source = input && typeof input === 'object' ? input : {};
  const difficulty =
    source.difficulty === undefined || source.difficulty === null || source.difficulty === '' ? 'basic' : String(source.difficulty);
  const songSeconds =
    source.songSeconds === undefined || source.songSeconds === null || source.songSeconds === ''
      ? HITSTER_DEFAULT_SONG_SECONDS
      : toInteger(source.songSeconds);
  return { difficulty, songSeconds };
}
function hitsterValidate(config) {
  const errors = [];
  if (!HITSTER_DIFFICULTIES.includes(config.difficulty))
    errors.push({ field: 'difficulty', message: 'La dificultat Hitster ha de ser Basic o Expert' });
  if (!Number.isInteger(config.songSeconds) || config.songSeconds < 1 || config.songSeconds > 600)
    errors.push({ field: 'songSeconds', message: 'La durada ha de ser un enter entre 1 i 600 segons' });
  return errors;
}

function hitsterMusicDefaults() {
  return { difficulty: 'basic', songSeconds: HITSTER_DEFAULT_SONG_SECONDS, blockId: '' };
}
function hitsterMusicNormalize(input) {
  const source = input && typeof input === 'object' ? input : {};
  return {
    difficulty:
      source.difficulty === undefined || source.difficulty === null || source.difficulty === '' ? 'basic' : String(source.difficulty),
    songSeconds:
      source.songSeconds === undefined || source.songSeconds === null || source.songSeconds === ''
        ? HITSTER_DEFAULT_SONG_SECONDS
        : toInteger(source.songSeconds),
    blockId: source.blockId === undefined || source.blockId === null ? '' : String(source.blockId)
  };
}
function hitsterMusicValidate(config) {
  const errors = hitsterValidate(config);
  if (!config.blockId.trim()) errors.push({ field: 'blockId', message: 'Selecciona un bloc musical' });
  return errors;
}
function hitsterCustomDefaults() {
  return { difficulty: 'basic', songSeconds: HITSTER_DEFAULT_SONG_SECONDS };
}
function hitsterCustomNormalize(input) {
  const source = input && typeof input === 'object' ? input : {};
  return {
    difficulty:
      source.difficulty === undefined || source.difficulty === null || source.difficulty === '' ? 'basic' : String(source.difficulty),
    songSeconds:
      source.songSeconds === undefined || source.songSeconds === null || source.songSeconds === ''
        ? HITSTER_DEFAULT_SONG_SECONDS
        : toInteger(source.songSeconds)
  };
}
function hitsterCustomValidate(config) {
  return hitsterValidate(config);
}

const games = {
  bingo: {
    id: 'bingo',
    name: 'Bingo',
    playlistLimits: () => ({ min: minimumPlaylistSongs(), max: maximumPlaylistSongs() }),
    description: 'Cartrons amb cançons: marca les que van sonant.',
    available: true,
    defaults: bingoDefaults,
    normalizeConfig: bingoNormalize,
    validate: bingoValidate,
    validateSetup: bingoValidateSetup
  },
  discovery: {
    id: 'discovery',
    name: 'Descobriment',
    playlistLimits: () => null,
    description: 'Sense sala ni cartrons: només anar descobrint les cançons (per a cartrons físics de bingo o Hitster).',
    available: true,
    usesPlayers: false,
    playlistDisplay: { show: true, onlyDiscovered: false },
    defaults: () => ({ lyrics: DEFAULT_LYRICS_MODE, songLimitEnabled: true, songLimit: maximumPlaylistSongs() }),
    normalizeConfig: discoveryNormalize,
    validate: discoveryValidate
  },
  // Activitat de sala sense cartrons ni playlist: no s'ofereix al wizard (s'hi entra des del botó «Karaoke» de la portada).
  karaoke: {
    id: 'karaoke',
    name: 'Karaoke',
    playlistLimits: () => null,
    description: 'Cua de cançons demanades pels jugadors, amb la lletra a la pantalla.',
    available: false,
    hidden: true,
    usesPlayers: true,
    defaults: () => ({ lyrics: 'always' }),
    normalizeConfig: () => ({ lyrics: 'always' }),
    validate: () => []
  },
  hitster: {
    id: 'hitster',
    name: 'Hitster',
    playlistLimits: () => null,
    description: 'Ordena les cançons per any de publicació.',
    available: false,
    hidden: true,
    defaults: () => ({}),
    normalizeConfig: () => ({}),
    validate: () => [{ field: 'gameType', message: 'El Hitster encara no està disponible' }]
  },
  'hitster-bso': {
    id: 'hitster-bso',
    name: 'Hitster BSO',
    playlistLimits: () => null,
    description: 'Endevina pel·lícules i sèries a partir de la seva banda sonora.',
    available: true,
    usesPlayers: true,
    defaults: hitsterDefaults,
    normalizeConfig: hitsterNormalize,
    validate: hitsterValidate
  },
  'hitster-music': {
    id: 'hitster-music',
    name: 'Hitster musical',
    playlistLimits: () => null,
    description: 'Endevina cançons, artistes i anys a partir de blocs musicals.',
    available: true,
    usesPlayers: true,
    defaults: hitsterMusicDefaults,
    normalizeConfig: hitsterMusicNormalize,
    validate: hitsterMusicValidate
  },
  'hitster-custom': {
    id: 'hitster-custom',
    name: 'Hitster Custom',
    playlistLimits: () => null,
    description: 'Juga amb qualsevol playlist i verifica les cançons abans de reproduir-les.',
    available: true,
    usesPlayers: true,
    defaults: hitsterCustomDefaults,
    normalizeConfig: hitsterCustomNormalize,
    validate: hitsterCustomValidate
  }
};

function getGame(id) {
  return games[String(id || 'bingo')] || null;
}
// Rang de cançons d'una playlist per a un joc: { min, max }, o null si el joc no en té (només cal almenys una cançó).
function playlistLimitsFor(gameType) {
  return getGame(gameType)?.playlistLimits?.() || null;
}
function publicCatalog() {
  return {
    games: Object.values(games)
      .filter(definition => !definition.hidden)
      .map(definition => ({
        id: definition.id,
        name: definition.name,
        description: definition.description,
        available: definition.available,
        usesPlayers: definition.usesPlayers !== false,
        playlistLimits: definition.playlistLimits?.() || null,
        playlistDisplay: playlistDisplayDefaults(definition),
        defaults: definition.defaults()
      })),
    limits: { bingo: bingoLimits }
  };
}
function usesPlayers(game) {
  return (getGame(game?.gameType) || games.bingo).usesPlayers !== false;
}
function configForGame(game) {
  const definition = getGame(game?.gameType) || games.bingo;
  return definition.normalizeConfig(game?.config);
}
function minimumSongsForConfig(config) {
  return Math.max(config.columns, config.rows * config.numbersPerRow);
}

const isKaraoke = game => game?.gameType === 'karaoke';

module.exports = {
  playlistLimitsFor,
  isKaraoke,
  usesPlayers,
  normalizePlaylistDisplay,
  getGame,
  publicCatalog,
  configForGame,
  minimumSongsForConfig,
  bingoDefaults,
  hitsterDefaults,
  hitsterValidate,
  hitsterMusicDefaults,
  hitsterMusicValidate,
  HITSTER_COLORS
};
