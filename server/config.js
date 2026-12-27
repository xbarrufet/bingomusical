function minimumPlaylistSongs() {
  const configured = Number.parseInt(process.env.BINGO_MIN_PLAYLIST_SONGS || '25', 10);
  return Number.isFinite(configured) && configured > 0 ? configured : 25;
}

function maximumPlaylistSongs() {
  const configured = Number.parseInt(process.env.BINGO_MAX_PLAYLIST_SONGS || '90', 10);
  return Number.isFinite(configured) && configured >= minimumPlaylistSongs() ? configured : 90;
}

function bingoNumColumns() {
  const configured = Number.parseInt(process.env.BINGO_NUM_COLUMS || '9', 10);
  return Number.isFinite(configured) && configured > 0 ? configured : 9;
}

function bingoNumRows() {
  const configured = Number.parseInt(process.env.BINGO_NUM_ROWS || '3', 10);
  return Number.isFinite(configured) && configured > 0 ? configured : 3;
}

module.exports = { minimumPlaylistSongs, maximumPlaylistSongs, bingoNumColumns, bingoNumRows };
