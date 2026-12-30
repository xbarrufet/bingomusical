// Partides de Hitster (BSO, musical i Custom): creació, inici, marcatge lliure del taulell i resum de colors encertats.
const crypto = require('crypto');
const hitsterMusicCatalog = require('../../db/hitster-music');
const hitsterCatalog = require('../../db/hitster-soundtracks');
const core = require('../../game');
const { saveGame } = require('../../db/repositories');
const { createCard, publicGame } = require('../../game');
const { HITSTER_COLORS } = require('../../games-catalog');
const { fail } = require('../errors');
const { assertPlaylistSize, isHitster, isSpotifyId, normalizePlaylistNumbers, spotifyPlaylistStub } = require('../game-support');
const { allPlaylists } = require('../playlist-service');
const { loadSpotifyPlaylist } = require('../spotify-service');

async function createHitsterGame({ data, config, gameType = 'hitster-bso' }, organizer) {
  const music = gameType === 'hitster-music';
  let entries;
  let source;
  if (music) {
    const block = await hitsterMusicCatalog.getBlock(config.blockId);
    if (!block || !block.isActive) fail(400, 'El bloc musical no existeix o està inactiu');
    entries = await hitsterMusicCatalog.activeTracks(config.blockId);
    if (!entries.length) fail(400, 'El bloc musical no té cap cançó activa');
    source = { id: block.id, name: block.name, description: 'Bloc musical Hitster', songCount: entries.length, songs: [] };
  } else {
    entries = await hitsterCatalog.list({ active: true });
    if (!entries.length) fail(400, 'El catàleg Hitster no té cap entrada activa');
    source = {
      id: 'hitster-catalog',
      name: 'Catàleg Hitster',
      description: 'Entrades actives del catàleg Hitster',
      songCount: entries.length,
      songs: []
    };
  }
  const players = (Array.isArray(data.players) ? data.players : [])
    .map(name => String(name).trim())
    .filter(Boolean)
    .slice(0, 40);
  const id = core.newGameId();
  const game = {
    id,
    groupId: id,
    hostId: organizer.testBypass ? null : organizer.id,
    gameType,
    config,
    playlist: source,
    cardFields: [],
    maxSongs: entries.length,
    playlistDisplay: { show: false, onlyDiscovered: false },
    status: 'lobby',
    drawn: [],
    paused: false,
    revealed: false,
    createdAt: Date.now(),
    players: players.map(name => ({ id: crypto.randomUUID(), name, connected: false, card: null })),
    hitster: { usedSoundtrackIds: [], currentRound: null }
  };
  await saveGame(game);
  return publicGame(game);
}

async function createHitsterCustomGame({ data, config }, organizer) {
  let playlist = allPlaylists().find(item => item.id === String(data.playlistId || ''));
  if (!playlist && isSpotifyId(data)) playlist = spotifyPlaylistStub(data);
  if (!playlist) fail(400, 'Selecciona una playlist vàlida');
  if (!playlist.songs?.length) playlist = await loadSpotifyPlaylist(playlist.spotifyUrl || playlist.id, organizer.id, null);
  playlist = normalizePlaylistNumbers(playlist);
  assertPlaylistSize(playlist.songs.length, null);
  const players = (Array.isArray(data.players) ? data.players : [])
    .map(name => String(name).trim())
    .filter(Boolean)
    .slice(0, 40);
  const id = core.newGameId();
  const game = {
    id,
    groupId: id,
    hostId: organizer.testBypass ? null : organizer.id,
    gameType: 'hitster-custom',
    config,
    playlist,
    cardFields: [],
    maxSongs: playlist.songs.length,
    playlistDisplay: { show: false, onlyDiscovered: false },
    status: 'lobby',
    drawn: [],
    paused: false,
    revealed: false,
    createdAt: Date.now(),
    musicbrainzContact: organizer.email || (organizer.testBypass ? 'test@example.com' : null),
    players: players.map(name => ({ id: crypto.randomUUID(), name, connected: false, card: null })),
    hitster: { usedSoundtrackIds: [], skippedTrackIds: [], currentRound: null }
  };
  await saveGame(game);
  return publicGame(game);
}

// Inici d'una partida Hitster: cal almenys un jugador connectat; cada jugador connectat rep el seu taulell.
async function startHitsterGame(game) {
  const connectedPlayers = game.players.filter(player => player.connected || (player.lastSeenAt && Date.now() - player.lastSeenAt < 30000));
  if (!connectedPlayers.length) fail(400, 'Encara no hi ha cap jugador connectat');
  connectedPlayers.forEach(player => {
    if (!player.card) player.card = createCard(game, player.id);
  });
  game.status = 'playing';
  await saveGame(game);
  return publicGame(game);
}

async function markHitsterCell(game, data, player) {
  if (!isHitster(game) || game.status !== 'playing') fail(409, 'La partida no està activa');
  const cell = player?.card?.cells?.find(item => item.id === String(data.cellId || ''));
  if (!cell || cell.empty) fail(404, 'Casella no trobada');
  cell.marked = Boolean(data.marked);
  await saveGame(game);
  return { ok: true, cell: { id: cell.id, marked: cell.marked } };
}

async function setHitsterCorrectColor(game, data) {
  if (!isHitster(game)) fail(400, 'Aquesta acció només està disponible a Hitster BSO');
  const player = game.players.find(item => item.id === data.playerId);
  if (!player) fail(404, 'Jugador no trobat');
  const color = String(data.color || game.hitster?.currentRound?.color || '');
  if (!HITSTER_COLORS.includes(color)) fail(400, 'Color Hitster invàlid');
  game.hitster ||= { usedSoundtrackIds: [], currentRound: null };
  game.hitster.correctColors ||= {};
  const colors = new Set(game.hitster.correctColors[player.id] || []);
  if (data.correct === false || (data.correct === undefined && colors.has(color))) colors.delete(color);
  else colors.add(color);
  game.hitster.correctColors[player.id] = [...colors].sort();
  await saveGame(game);
  return publicGame(game);
}

module.exports = { createHitsterGame, createHitsterCustomGame, startHitsterGame, markHitsterCell, setHitsterCorrectColor };
