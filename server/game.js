const crypto = require('crypto');
const os = require('os');
const { playlistSummary } = require('./playlists');
const { configForGame, familyOf, isHitster, isHitsterHits } = require('./games-catalog');
const { publicPlayback } = require('./lyrics/playback');
const { HITSTER_COLORS } = require('./games-catalog');
const { currentRound, isRevealed, hitsterOf } = require('./rounds');

// Ronda pública: la mateixa forma per a tots els jocs. El jugador només en veu el número i l'estat; la cançó només es
// veu un cop revelada (l'administrador la veu sempre).
function publicRound(round, audience, gameType) {
  const base = { number: round.number, playlistNumber: round.playlistNumber ?? round.number, status: round.status };
  if (audience === 'player')
    return gameType === 'carrera' && isRevealed(round)
      ? { ...base, song: round.song, ...(round.carreraSolution ? { carreraSolution: round.carreraSolution } : {}) }
      : base;
  return {
    id: round.id,
    ...base,
    startedAt: round.startedAt,
    deadlineAt: round.deadlineAt ?? null,
    timerPausedAt: round.timerPausedAt ?? null,
    song: audience === 'admin' || isRevealed(round) ? round.song : null,
    ...(isRevealed(round) && round.carreraSolution ? { carreraSolution: round.carreraSolution } : {})
  };
}

function publicGame(game, audience = 'admin', { playerId = null, tv = false } = {}) {
  const rounds = (game.rounds || []).map(round => publicRound(round, audience, game.gameType));
  const players = game.players.map(({ joinTokenHash, connectedAt, lastSeenAt, ...player }) => player);
  const result = {
    id: game.id,
    gameType: game.gameType || 'bingo',
    family: familyOf(game),
    config: configForGame(game),
    playlist: playlistSummary(game.playlist),
    cardFields: game.cardFields,
    maxSongs: game.maxSongs,
    players,
    rounds,
    round: currentRoundView(game, rounds.at(-1) || null, audience, playerId, tv),
    paused: game.paused,
    status: game.status,
    playlistDisplay: game.playlistDisplay || { show: false, onlyDiscovered: false },
    createdAt: game.createdAt,
    ...(game.status === 'finished' && game.finalResults && (audience !== 'player' || game.gameType === 'carrera')
      ? { finalResults: game.finalResults }
      : {}),
    ...(game.status === 'finished' && audience === 'player' && playerId && players.some(player => player.id === playerId)
      ? { playerOutcome: game.finalResults?.winners?.includes(playerId) ? 'winner' : 'participant' }
      : {}),
    ...(audience === 'player' ? {} : { playback: publicPlayback(game) }),
    ...(audience === 'admin' ? { deviceId: game.deviceId || null, playbackWarning: game.playbackWarning || null } : {})
  };
  if (isHitster(game)) result.hitster = hitsterView(game, audience);
  return result;
}

// La ronda actual: la pública més, a Hitster, les seves dades pròpies. Un jugador de Hitster rep el temps de la ronda
// (per al compte enrere) encara que no vegi la cançó.
function currentRoundView(game, view, audience, playerId, tv) {
  if (!view) return null;
  if (!isHitster(game)) return view;
  const current = currentRound(game);
  const timing =
    audience === 'player'
      ? { startedAt: current.startedAt, deadlineAt: current.deadlineAt ?? null, timerPausedAt: current.timerPausedAt ?? null }
      : {};
  return { ...view, ...timing, hitster: hitsterRoundView(game, audience, playerId, tv) };
}

// Estat de partida de Hitster (no depèn de la ronda).
function hitsterView(game, audience) {
  const hitster = game.hitster || {};
  return {
    colors: HITSTER_COLORS,
    prepare: hitster.prepare || null,
    ...(audience !== 'player' ? { correctColors: hitster.correctColors || {} } : {})
  };
}

function hitsterRoundView(game, audience, playerId = null, isLinkedTv = false) {
  const current = currentRound(game);
  const round = hitsterOf(current);
  if (!round) return null;
  const answers = (round.answers || []).map(answer => ({
    playerId: answer.playerId,
    playerName: answer.playerName,
    submittedAt: answer.submittedAt,
    status: answer.status,
    ...(audience === 'admin' || audience === 'screen' || (audience === 'player' && answer.playerId === playerId)
      ? {
          value: answer.value,
          correct: answer.correct,
          automaticCorrect: answer.automaticCorrect ?? answer.correct ?? null,
          validatedCorrect: answer.validatedCorrect ?? answer.correct ?? null,
          validationStatus: answer.validationStatus ?? answer.status
        }
      : {})
  }));
  const view = {
    color: round.color,
    pauseRequestedAt: round.pauseRequestedAt || null,
    playbackPausedAt: round.playbackPausedAt || null,
    playbackPauseError: round.playbackPauseError || null,
    validationConfirmedAt: round.validationConfirmedAt || null,
    answeredPlayerIds: answers.map(answer => answer.playerId),
    myAnswer: answers.find(answer => answer.playerId === playerId) || null,
    answers,
    question: round.question
  };
  if (audience === 'admin') {
    view.soundtrack = round.soundtrack;
    view.cover = current.song.cover || round.soundtrack?.image || round.soundtrack?.cover || null;
  }
  if (current.status !== 'answering') {
    if (isHitsterHits(game) && (audience === 'admin' || isLinkedTv)) view.review = round.review || null;
    // Rondes revelades abans d'afegir els camps de cançó a la solució: es completen des de la pista.
    view.solution =
      round.solution && round.kind !== 'music' && round.solution.songTitle === undefined && round.soundtrack
        ? { ...round.solution, songTitle: round.soundtrack.trackTitle || null, songArtist: round.soundtrack.albumTitle || 'Banda sonora' }
        : round.solution;
    view.cover = current.song.cover || null;
  }
  return view;
}

function randomize(items) {
  return [...items].sort(() => Math.random() - 0.5);
}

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
  const counts = capacities.map(capacity => (capacity ? 1 : 0));
  let remaining = rowCount * numbersPerRow - counts.reduce((total, count) => total + count, 0);
  while (remaining > 0) {
    const available = capacities
      .map((capacity, column) => column)
      .filter(column => counts[column] < Math.min(rowCount, capacities[column]));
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
  if (activeColumns < 1 || totalNumbers < activeColumns || totalCapacity < totalNumbers)
    throw new Error(
      `No es pot generar un cartró de ${rowCount} files: calen ${totalNumbers} números i no hi ha prou capacitat per columna`
    );
  const lastActiveColumn = capacities.reduce((last, capacity, column) => (capacity ? column : last), -1);
  for (let attempt = 0; attempt < 3000; attempt++) {
    const counts = chooseColumnCounts(capacities, rowCount, numbersPerRow);
    if (!counts) continue;
    const rows = Array.from({ length: rowCount }, () => Array(capacities.length).fill(0));
    const rowTotals = Array(rowCount).fill(0);
    const columns = randomize(counts.map((count, column) => ({ count, column })).filter(item => item.count));
    let budget = 2000;
    const fill = index => {
      if (--budget < 0) return false;
      if (index === columns.length)
        return rowTotals.every(total => total === numbersPerRow) && hasNoLongEmptyRuns(rows, lastActiveColumn, rowCount);
      const { count, column } = columns[index];
      const options = randomize(
        combinations(
          Array.from({ length: rowCount }, (_, row) => row),
          count
        )
      );
      for (const selectedRows of options) {
        if (selectedRows.some(row => rowTotals[row] >= numbersPerRow)) continue;
        selectedRows.forEach(row => {
          rows[row][column] = 1;
          rowTotals[row]++;
        });
        if (fill(index + 1)) return true;
        selectedRows.forEach(row => {
          rows[row][column] = 0;
          rowTotals[row]--;
        });
      }
      return false;
    };
    if (fill(0)) return rows.map(row => row.map((hasSong, column) => (hasSong ? column : null)).filter(column => column !== null));
  }
  throw new Error('No s’ha pogut generar un cartró de bingo vàlid');
}

function createCard(game, playerId) {
  if (isHitster(game)) return createHitsterCard(playerId);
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
  const rows = cardPattern(
    songsByColumn.map(columnSongs => columnSongs.length),
    rowCount,
    numbersPerRow
  );
  const songByPosition = new Map();
  for (let column = 0; column < columns; column++) {
    const selectedRows = rows.map((row, index) => (row.includes(column) ? index : null)).filter(index => index !== null);
    const songs = randomize(songsByColumn[column])
      .slice(0, selectedRows.length)
      .sort((first, second) => Number(first.number) - Number(second.number));
    selectedRows.forEach((row, index) => songByPosition.set(`${row}-${column}`, songs[index]));
  }
  const drawnNumbers = new Set((game.rounds || []).map(round => String(round.playlistNumber ?? round.number ?? '')));
  const cells = [];
  for (let row = 0; row < rowCount; row++)
    for (let column = 0; column < columns; column++) {
      const song = songByPosition.get(`${row}-${column}`);
      cells.push(
        song
          ? {
              id: `${playerId}-${row}-${column}`,
              row,
              column,
              number: song.number,
              title: song.title,
              artist: song.artist,
              marked: drawnNumbers.has(String(song.number))
            }
          : { id: `${playerId}-${row}-${column}`, row, column, empty: true, marked: false }
      );
    }
  return { playerId, rows: rowCount, columns, cells };
}

function createHitsterCard(playerId) {
  const colors = randomize(HITSTER_COLORS.flatMap(color => Array.from({ length: 5 }, () => color)));
  return {
    playerId,
    rows: 5,
    columns: 5,
    cells: colors.map((color, index) => ({
      id: `${playerId}-${index}`,
      row: Math.floor(index / 5),
      column: index % 5,
      color,
      marked: false
    }))
  };
}

function syncDrawnMarks(game, card) {
  const drawnNumbers = new Set((game.rounds || []).map(round => String(round.playlistNumber ?? round.number ?? '')));
  for (const cell of card.cells || []) if (!cell.empty && drawnNumbers.has(String(cell.number))) cell.marked = true;
  return card;
}

function localIp() {
  const interfaces = os.networkInterfaces();
  for (const entries of Object.values(interfaces))
    for (const entry of entries || []) if (entry.family === 'IPv4' && !entry.internal) return entry.address;
  return '127.0.0.1';
}

function newGameId() {
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}
module.exports = { cardPattern, publicGame, createCard, syncDrawnMarks, localIp, newGameId, createHitsterCard };
