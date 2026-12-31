function maximumPlaylistSongs() {
  const configured = Number.parseInt(process.env.BINGO_MAX_PLAYLIST_SONGS || '90', 10);
  return Number.isFinite(configured) && configured > 0 ? configured : 90;
}

function bingoNumColumns() {
  const configured = Number.parseInt(process.env.BINGO_NUM_COLUMS || '9', 10);
  return Number.isFinite(configured) && configured > 0 ? configured : 9;
}

function bingoNumRows() {
  const configured = Number.parseInt(process.env.BINGO_NUM_ROWS || '3', 10);
  return Number.isFinite(configured) && configured > 0 ? configured : 3;
}

function bingoNumbersPerRow() {
  const configured = Number.parseInt(process.env.BINGO_NUMBERS_PER_ROW || '5', 10);
  return Number.isFinite(configured) && configured > 0 ? configured : 5;
}

const bingoLimits = { rows: { min: 1, max: 6 }, columns: { min: 3, max: 15 } };

// Peticions pendents màximes a la cua de Karaoke (comptant les de l'organitzador).
const KARAOKE_MAX_QUEUE = 5;

module.exports = {
  KARAOKE_MAX_QUEUE,
  maximumPlaylistSongs,
  bingoNumColumns,
  bingoNumRows,
  bingoNumbersPerRow,
  bingoLimits
};
