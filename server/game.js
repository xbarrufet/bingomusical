const crypto = require('crypto');
const os = require('os');
const { playlistSummary } = require('./playlists');
const { configForGame } = require('./games-catalog');
const { publicPlayback } = require('./playback');
const { KARAOKE_MAX_QUEUE } = require('./config');

// Vista pública del Karaoke: cap token ni identificador de jugador. `mine` només es calcula si el jugador s'identifica.
function karaokeView(game, audience, playerId) {
  const current = game.drawn.at(-1);
  return {
    maxQueue: KARAOKE_MAX_QUEUE,
    queue: (game.karaokeQueue || []).map(item => ({ id: item.id, name: item.name, title: item.song.title, artist: item.song.artist, image: item.song.image || null, ...(audience === 'player' ? { mine: Boolean(playerId) && item.participantId === playerId } : {}) })),
    current: current ? { title: current.title, artist: current.artist, requestedBy: current.requestedBy || null } : null
  };
}

function publicGame(game, audience = 'admin', { playerId = null } = {}) {
  const drawn = audience === 'player' ? game.drawn.map(song => ({ playlistNumber: song.playlistNumber })) : audience === 'screen' ? game.drawn.map(song => song.revealed ? song : {}) : game.drawn;
  const players = game.players.map(({ joinTokenHash, connectedAt, lastSeenAt, ...player }) => player);
  return { id: game.id, gameType: game.gameType || 'bingo', config: configForGame(game), playlist: playlistSummary(game.playlist), cardFields: game.cardFields, maxSongs: game.maxSongs, players, drawn, paused: game.paused, revealed: game.revealed, status: game.status, playlistDisplay: game.playlistDisplay || { show: false, onlyDiscovered: false }, createdAt: game.createdAt, ...(game.gameType === 'karaoke' ? { karaoke: karaokeView(game, audience, playerId) } : {}), ...(audience === 'player' ? {} : { playback: publicPlayback(game) }), ...(audience === 'admin' ? { deviceId: game.deviceId || null, playbackWarning: game.playbackWarning || null } : {}) };
}

function randomize(items) { return [...items].sort(() => Math.random() - 0.5); }

function combinations(items, size) {
  if (size === 0) return [[]];
  if (items.length < size) return [];
  const result = [];
  for (let index = 0; index <= items.length - size; index++) {
    for (const rest of combinations(items.slice(index + 1), size - 1)) result.push([items[index], ...rest]);
  }
  return result;
}

function chooseColumnCounts(capacities, rowCount, numbersPerRow) {
  const counts = capacities.map(capacity => capacity ? 1 : 0);
  let remaining = rowCount * numbersPerRow - counts.reduce((total, count) => total + count, 0);
  while (remaining > 0) {
    const available = capacities.map((capacity, column) => column).filter(column => counts[column] < Math.min(rowCount, capacities[column]));
    if (!available.length) return null;
    const column = available[Math.floor(Math.random() * available.length)];
    counts[column]++;
    remaining--;
  }
  return counts;
}

function hasNoLongEmptyRuns(rows, lastActiveColumn, rowCount) {
  return rows.every(row => !new RegExp(`0{${rowCount}}`).test(row.slice(0, lastActiveColumn + 1).join('')));
}

function cardPattern(capacities, rowCount, numbersPerRow) {
  const totalNumbers = rowCount * numbersPerRow;
  const activeColumns = capacities.filter(Boolean).length;
  const totalCapacity = capacities.reduce((total, capacity) => total + Math.min(rowCount, capacity), 0);
  if (activeColumns < 1 || totalNumbers < activeColumns || totalCapacity < totalNumbers) throw new Error(`No es pot generar un cartró de ${rowCount} files: calen ${totalNumbers} números i no hi ha prou capacitat per columna`);
  const lastActiveColumn = capacities.reduce((last, capacity, column) => capacity ? column : last, -1);
  for (let attempt = 0; attempt < 3000; attempt++) {
    const counts = chooseColumnCounts(capacities, rowCount, numbersPerRow);
    if (!counts) continue;
    const rows = Array.from({ length: rowCount }, () => Array(capacities.length).fill(0));
    const rowTotals = Array(rowCount).fill(0);
    const columns = randomize(counts.map((count, column) => ({ count, column })).filter(item => item.count));
    let budget = 2000;
    const fill = index => {
      if (--budget < 0) return false;
      if (index === columns.length) return rowTotals.every(total => total === numbersPerRow) && hasNoLongEmptyRuns(rows, lastActiveColumn, rowCount);
      const { count, column } = columns[index];
      const options = randomize(combinations(Array.from({ length: rowCount }, (_, row) => row), count));
      for (const selectedRows of options) {
        if (selectedRows.some(row => rowTotals[row] >= numbersPerRow)) continue;
        selectedRows.forEach(row => { rows[row][column] = 1; rowTotals[row]++; });
        if (fill(index + 1)) return true;
        selectedRows.forEach(row => { rows[row][column] = 0; rowTotals[row]--; });
      }
      return false;
    };
    if (fill(0)) return rows.map(row => row.map((hasSong, column) => hasSong ? column : null).filter(column => column !== null));
  }
  throw new Error('No s’ha pogut generar un cartró de bingo vàlid');
}

function createCard(game, playerId) {
  const { columns, rows: rowCount, numbersPerRow } = configForGame(game);
  const songs = (game.playlist.songs || []).map((song, index) => ({ ...song, number: index + 1 }));
  if (songs.length < columns) throw new Error(`La playlist necessita almenys ${columns} cançons per omplir les columnes`);
  const baseRangeSize = Math.floor(songs.length / columns);
  const extraRanges = songs.length % columns;
  const songsByColumn = Array.from({ length: columns }, (_, column) => {
    const start = column * baseRangeSize + Math.min(column, extraRanges);
    const size = baseRangeSize + (column < extraRanges ? 1 : 0);
    const columnSongs = songs.slice(start, start + size);
    const songsByNumber = new Map();
    for (const song of columnSongs) if (!songsByNumber.has(song.number)) songsByNumber.set(song.number, song);
    return [...songsByNumber.values()];
  });
  const rows = cardPattern(songsByColumn.map(columnSongs => columnSongs.length), rowCount, numbersPerRow);
  const songByPosition = new Map();
  for (let column = 0; column < columns; column++) {
    const selectedRows = rows.map((row, index) => row.includes(column) ? index : null).filter(index => index !== null);
    const songs = randomize(songsByColumn[column]).slice(0, selectedRows.length).sort((first, second) => Number(first.number) - Number(second.number));
    selectedRows.forEach((row, index) => songByPosition.set(`${row}-${column}`, songs[index]));
  }
  const drawnNumbers = new Set((game.drawn || []).map(song => String(song.playlistNumber ?? song.number ?? '')));
  const cells = [];
  for (let row = 0; row < rowCount; row++) for (let column = 0; column < columns; column++) {
    const song = songByPosition.get(`${row}-${column}`);
    cells.push(song ? { id: `${playerId}-${row}-${column}`, row, column, number: song.number, title: song.title, artist: song.artist, marked: drawnNumbers.has(String(song.number)) } : { id: `${playerId}-${row}-${column}`, row, column, empty: true, marked: false });
  }
  return { playerId, rows: rowCount, columns, cells };
}

function syncDrawnMarks(game, card) {
  const drawnNumbers = new Set((game.drawn || []).map(song => String(song.playlistNumber ?? song.number ?? '')));
  for (const cell of card.cells || []) if (!cell.empty && drawnNumbers.has(String(cell.number))) cell.marked = true;
  return card;
}

function localIp() {
  const interfaces = os.networkInterfaces();
  for (const entries of Object.values(interfaces)) for (const entry of entries || []) if (entry.family === 'IPv4' && !entry.internal) return entry.address;
  return '127.0.0.1';
}

function newGameId() { return crypto.randomBytes(3).toString('hex').toUpperCase(); }
module.exports = { cardPattern, publicGame, createCard, syncDrawnMarks, localIp, newGameId };
