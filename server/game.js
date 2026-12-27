const crypto = require('crypto');
const os = require('os');
const { playlistSummary } = require('./playlists');

function publicGame(game, audience = 'admin') {
  const drawn = audience === 'player' ? game.drawn.map(() => ({})) : audience === 'screen' ? game.drawn.map(song => song.revealed ? song : {}) : game.drawn;
  const players = game.players.map(({ joinTokenHash, connectedAt, lastSeenAt, ...player }) => player);
  return { id: game.id, playlist: playlistSummary(game.playlist), cardFields: game.cardFields, maxSongs: game.maxSongs, players, drawn, paused: game.paused, revealed: game.revealed, status: game.status, createdAt: game.createdAt };
}

function cardPattern() {
  const columnCounts = Array(9).fill(1);
  [...Array(9).keys()].sort(() => Math.random() - 0.5).slice(0, 6).forEach(column => columnCounts[column]++);
  const slots = columnCounts.flatMap((count, column) => Array(count).fill(column));
  for (let attempt = 0; attempt < 1000; attempt++) {
    const shuffled = [...slots].sort(() => Math.random() - 0.5);
    const rows = [shuffled.slice(0, 5), shuffled.slice(5, 10), shuffled.slice(10, 15)];
    if (rows.every(row => new Set(row).size === 5)) return rows;
  }
  return [[0, 1, 2, 3, 4], [0, 1, 5, 6, 7], [2, 3, 4, 5, 8]];
}

function createCard(game, playerId) {
  const rows = cardPattern();
  const songByPosition = new Map();
  const positions = rows.flatMap((columns, row) => columns.map(column => `${row}-${column}`));
  [...game.playlist.songs].sort(() => Math.random() - 0.5).slice(0, positions.length).forEach((song, index) => songByPosition.set(positions[index], song));
  const cells = [];
  for (let row = 0; row < 3; row++) for (let column = 0; column < 9; column++) {
    const song = songByPosition.get(`${row}-${column}`);
    cells.push(song ? { id: `${playerId}-${row}-${column}`, row, column, number: song.number, title: song.title, artist: song.artist, marked: false } : { id: `${playerId}-${row}-${column}`, row, column, empty: true, marked: false });
  }
  return { playerId, rows: 3, columns: 9, cells };
}

function localIp() {
  const interfaces = os.networkInterfaces();
  for (const entries of Object.values(interfaces)) for (const entry of entries || []) if (entry.family === 'IPv4' && !entry.internal) return entry.address;
  return '127.0.0.1';
}

function newGameId() { return crypto.randomBytes(3).toString('hex').toUpperCase(); }
module.exports = { publicGame, createCard, localIp, newGameId };
