// Logging d'esdeveniments de partida: camps comuns (gameId, gameType) i origen de l'acció.
const log = require('../logger');

const gameLog = game => log.child({ gameId: game.id, gameType: game.gameType });
// Una acció l'executa l'organitzador o, amb la seva credencial, una TV vinculada (organizer.viaTv).
const sourceOf = organizer => (organizer?.viaTv ? 'tv' : 'organizer');

function logGameCreated(game, organizer) {
  gameLog(game).info('game.created', {
    organizerId: organizer?.id ?? null,
    songCount: game.playlist?.songs?.length ?? game.maxSongs ?? 0,
    presetPlayers: game.players?.length ?? 0
  });
}

function logCardGenerated(game, player, origin) {
  gameLog(game).info('card.generated', { playerId: player.id, playerName: player.name, origin });
}

module.exports = { gameLog, sourceOf, logGameCreated, logCardGenerated };
