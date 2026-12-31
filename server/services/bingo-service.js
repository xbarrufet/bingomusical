// Bingo: cartró per jugador, inici de partida i marcatge de caselles.
const crypto = require('crypto');
const core = require('../game');
const { saveGame } = require('../db/repositories');
const { createCard, publicGame } = core;
const { playlistLimitsFor } = require('../games-catalog');
const { fail } = require('./errors');
const {
  assertPlaylistSize,
  capPlaylist,
  hasStarted,
  isSpotifyId,
  normalizePlaylistNumbers,
  playlistCount,
  spotifyPlaylistStub
} = require('./game-support');
const { allPlaylists } = require('./playlist-service');
const { loadSpotifyPlaylist } = require('./spotify-service');
const { logGameCreated, logCardGenerated } = require('./game-log');

// Rep la playlist i la configuració ja validades per createGame.
async function createBingoGame({ data, gameType, config, playlist, playlistDisplay, count }, organizer) {
  const players = (Array.isArray(data.players) ? data.players : [])
    .map(name => String(name).trim())
    .filter(Boolean)
    .slice(0, 40);
  const requestedFields = Array.isArray(data.cardFields) ? data.cardFields : ['number', 'title', 'artist'];
  const cardFields = ['number', 'title', 'artist'].filter(field => requestedFields.includes(field));
  if (!cardFields.length) fail(400, 'Selecciona com a mínim un camp del cartró');
  const id = core.newGameId();
  const game = {
    id,
    groupId: id,
    hostId: organizer.testBypass ? null : organizer.id,
    gameType,
    config,
    playlist,
    cardFields,
    maxSongs: count,
    playlistDisplay,
    status: 'lobby',
    drawn: [],
    paused: false,
    revealed: false,
    createdAt: Date.now(),
    players: players.map(name => ({ id: crypto.randomUUID(), name, connected: false, card: null }))
  };
  await saveGame(game);
  logGameCreated(game, organizer);
  return publicGame(game);
}

async function startBingoGame(game, data, organizer) {
  if (data.playlistId) {
    let selected = allPlaylists().find(item => item.id === String(data.playlistId));
    if (isSpotifyId(data)) selected = spotifyPlaylistStub(data);
    if (!selected) fail(400, 'Selecciona una playlist vàlida');
    assertPlaylistSize(playlistCount(selected), playlistLimitsFor(game.gameType));
    if (hasStarted(game)) fail(409, 'No pots canviar la playlist quan la partida ja ha començat');
    game.playlist = normalizePlaylistNumbers(capPlaylist(selected, playlistLimitsFor(game.gameType)));
  }
  if (!game.playlist.songs?.length)
    game.playlist = await loadSpotifyPlaylist(
      game.playlist.spotifyUrl || game.playlist.id.replace(/^spotify-/, ''),
      organizer.id,
      playlistLimitsFor(game.gameType)
    );
  game.maxSongs = game.playlist.songs.length;
  const connectedPlayers = game.players.filter(player => player.connected || (player.lastSeenAt && Date.now() - player.lastSeenAt < 30000));
  if (!connectedPlayers.length) fail(400, 'Encara no hi ha cap jugador connectat');
  try {
    connectedPlayers.forEach(player => {
      if (!player.card) {
        player.card = createCard(game, player.id);
        logCardGenerated(game, player, 'start');
      }
    });
  } catch (error) {
    fail(400, error.message);
  }
  game.status = 'playing';
  await saveGame(game);
  return publicGame(game);
}

async function markBingoCell(game, data, player) {
  const cell = player?.card?.cells?.find(item => item.id === String(data.cellId || ''));
  if (!cell || cell.empty) fail(404, 'Casella no trobada');
  cell.marked = Boolean(data.marked);
  await saveGame(game);
  return { ok: true, cell: { id: cell.id, marked: cell.marked } };
}

module.exports = { createBingoGame, startBingoGame, markBingoCell };
