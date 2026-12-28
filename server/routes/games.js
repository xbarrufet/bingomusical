const { findGame, listOpenGames } = require('../db/repositories');
const service = require('../services/game-service');
const { requireOrganizer } = require('../auth/organizer-auth');
const { body, send } = require('../response');
const { publicCatalog } = require('../games-catalog');

// Accions de l'organitzador sobre una partida: ruta -> funció del servei (game, data, organitzador).
const organizerActions = {
  pause: (game, data, organizer) => service.pauseGame(game, organizer),
  resume: (game, data, organizer) => service.resumeGame(game, organizer),
  reveal: game => service.revealSong(game),
  draw: (game, data, organizer) => service.drawSong(game, organizer)
};

async function handle(req, res, url) {
  try { return await route(req, res, url); }
  catch (error) {
    if (error instanceof service.GameError) return send(res, error.status, { error: error.message, ...error.extra });
    throw error;
  }
}

async function route(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean);
  if (req.method === 'GET' && parts.length === 2) {
    const organizer = await requireOrganizer(req, res);
    if (!organizer) return true;
    return send(res, 200, { games: await listOpenGames(organizer.testBypass ? null : organizer.id) });
  }
  if (req.method === 'GET' && parts.length === 3 && parts[2] === 'catalog') {
    const organizer = await requireOrganizer(req, res);
    if (!organizer) return true;
    return send(res, 200, publicCatalog());
  }
  if (req.method === 'POST' && parts.length === 2) {
    const organizer = await requireOrganizer(req, res);
    if (!organizer) return true;
    return send(res, 201, await service.createGame(await body(req), organizer));
  }
  if (parts.length < 2) return false;
  const game = await findGame(parts[2]);
  if (!game) return send(res, 404, { error: 'Partida no trobada' });
  if (req.method === 'GET' && parts.length === 3) {
    const audience = url.searchParams.get('view') || 'admin';
    if (audience === 'admin' && !await requireOrganizer(req, res, game)) return true;
    return send(res, 200, await service.getGameView(game, audience));
  }
  if (req.method === 'GET' && parts.length === 4 && parts[3] === 'lyrics') return send(res, 200, await service.getLyrics(game));
  if (parts.length < 3 || req.method !== 'POST') return false;
  const action = parts[3] === 'lyrics' ? `lyrics/${parts[4]}` : parts[3];
  if (action === 'close') {
    const organizer = await requireOrganizer(req, res, game);
    if (!organizer) return true;
    return send(res, 200, await service.closeGame(game, organizer));
  }
  if (game.status === 'finished') return send(res, 409, { error: 'Partida finalitzada', code: 'game_finished' });
  // Accions de jugador: s'autentiquen amb el seu token, no amb sessió d'organitzador.
  if (action === 'join') return send(res, 200, await service.joinGame(game, await body(req)));
  if (action === 'heartbeat') return send(res, 200, await service.heartbeat(game, await body(req)));
  if (action === 'mark') return send(res, 200, await service.markCell(game, await body(req)));
  const organizer = await requireOrganizer(req, res, game);
  if (!organizer) return true;
  if (action === 'lyrics/prefetch') return send(res, 200, await service.prefetchLyricsFor(game, await body(req), organizer));
  if (action === 'lyrics/offset') return send(res, 200, await service.setLyricsOffset(game, await body(req)));
  if (action === 'start') return send(res, 200, await service.startGame(game, await body(req), organizer));
  if (action === 'playlist') return send(res, 200, await service.changePlaylist(game, await body(req)));
  if (organizerActions[action]) return send(res, 200, await organizerActions[action](game, {}, organizer));
  return false;
}
module.exports = { handle };
