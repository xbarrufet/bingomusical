const { findGame, listOpenGames } = require('../db/repositories');
const { getTvSession, pairTvSession } = require('../db/tv-sessions');
const service = require('../services/game-service');
const karaoke = require('../services/karaoke-service');
const { requireOrganizer } = require('../auth/organizer-auth');
const { body, send, logRouteError } = require('../response');
const { publicCatalog } = require('../games-catalog');
const log = require('../logger');

// Accions de l'organitzador sobre una partida: ruta -> funció del servei (game, data, organitzador).
const organizerActions = {
  pause: (game, data, organizer) => service.pauseGame(game, organizer),
  resume: (game, data, organizer) => service.resumeGame(game, organizer),
  reveal: (game, data, organizer) => service.revealSong(game, organizer),
  draw: (game, data, organizer) => service.drawSong(game, organizer),
  device: (game, data, organizer) => service.setDevice(game, data, organizer)
};

// Una TV vinculada només pot executar aquestes accions, i només sobre la seva partida.
const TV_ACTIONS = new Set([
  'start',
  'pause',
  'resume',
  'reveal',
  'draw',
  'lyrics/offset',
  'karaoke/play',
  'hitster/resolve',
  'hitster/validate',
  'hitster/confirm',
  'hitster/reveal',
  'hitster/data/edit',
  'hitster/data/confirm',
  'hitster/round'
]);

async function handle(req, res, url) {
  try {
    return await route(req, res, url);
  } catch (error) {
    if (error instanceof service.GameError) {
      logRouteError({ message: error.message, code: error.extra?.code }, error.status);
      return send(res, error.status, { error: error.message, ...error.extra });
    }
    throw error;
  }
}

// Qui actua en una acció de Karaoke: un jugador (amb el seu token) o l'organitzador. Respon 401 i retorna null si no és ningú.
async function karaokeActor(req, res, game, data) {
  const joinToken = data.joinToken || req.headers['x-join-token'];
  if (joinToken) return { player: await karaoke.authenticatePlayer(game, data.playerId || req.headers['x-player-id'], joinToken) };
  const organizer = await requireOrganizer(req, res, game);
  return organizer ? { organizer } : null;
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
    const tvSession =
      audience === 'screen' && req.headers['x-tv-secret']
        ? await getTvSession(req.headers['x-tv-session'], req.headers['x-tv-secret'])
        : null;
    if (tvSession && tvSession.gameId !== game.id) {
      log.warn('tv.action_rejected', { gameId: game.id, action: 'view', reason: 'not_paired' });
      return send(res, 403, { error: 'La TV no està vinculada a aquesta partida' });
    }
    if (audience === 'admin' && !(await requireOrganizer(req, res, game))) return true;
    return send(
      res,
      200,
      await service.getGameView(game, audience, { playerId: url.searchParams.get('playerId') || null, tv: Boolean(tvSession) }),
      {
        'Cache-Control': 'no-store'
      }
    );
  }
  if (req.method === 'GET' && parts.length === 5 && parts[3] === 'karaoke' && parts[4] === 'search') {
    if (game.status === 'finished') return send(res, 409, { error: 'Partida finalitzada', code: 'game_finished' });
    const actor = await karaokeActor(req, res, game, {});
    if (!actor) return true;
    return send(res, 200, await karaoke.search(game, url.searchParams.get('q'), actor), { 'Cache-Control': 'no-store' });
  }
  if (req.method === 'GET' && parts.length === 4 && parts[3] === 'songs') return send(res, 200, service.getSongs(game));
  if (req.method === 'GET' && parts.length === 4 && parts[3] === 'lyrics') return send(res, 200, await service.getLyrics(game));
  if (parts.length < 3 || req.method !== 'POST') return false;
  const action =
    parts[3] === 'lyrics' || parts[3] === 'tv' || parts[3] === 'karaoke'
      ? `${parts[3]}/${parts[4]}`
      : parts[3] === 'hitster'
        ? `${parts[3]}/${parts[4]}${parts[5] ? `/${parts[5]}` : ''}`
        : parts[3];
  // Credencial de TV: es resol abans de qualsevol altra autorització perquè mai pugui actuar com a organitzador.
  let tvOrganizer = null;
  if (req.headers['x-tv-secret']) {
    if (
      !TV_ACTIONS.has(action) ||
      (action === 'karaoke/play' && game.gameType !== 'karaoke') ||
      (action.startsWith('hitster/') && !['hitster-bso', 'hitster-custom'].includes(game.gameType))
    ) {
      log.warn('tv.action_rejected', { gameId: game.id, gameType: game.gameType, action, reason: 'action_not_allowed' });
      return send(res, 403, { error: 'Aquesta acció no està permesa des de la TV' });
    }
    const session = await getTvSession(req.headers['x-tv-session'], req.headers['x-tv-secret']);
    if (!session || session.gameId !== game.id) {
      log.warn('tv.action_rejected', { gameId: game.id, gameType: game.gameType, action, reason: 'not_paired' });
      return send(res, 403, { error: 'La TV no està vinculada a aquesta partida' });
    }
    tvOrganizer = { id: game.hostId, viaTv: true };
  }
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
  if (action === 'hitster/answer') {
    const data = await body(req);
    if (!(await service.touchParticipant(game.id, data.playerId, data.joinToken)))
      return send(res, 401, { error: 'Token de jugador invàlid', code: 'participant_auth_required' });
    return send(res, 200, await service.answerHitster(game, data));
  }
  // Peticions de Karaoke: les poden fer l'organitzador (qualsevol) i els jugadors (les seves). Mai la TV.
  if (action === 'karaoke/request' || action === 'karaoke/cancel') {
    const data = await body(req);
    const actor = await karaokeActor(req, res, game, data);
    if (!actor) return true;
    return send(res, 200, await (action === 'karaoke/request' ? karaoke.request : karaoke.cancel)(game, data, actor));
  }
  const organizer = tvOrganizer || (await requireOrganizer(req, res, game));
  if (!organizer) return true;
  if (action === 'tv/pair') {
    const paired = await pairTvSession((await body(req)).code, game.id);
    if (!paired) {
      log.warn('tv.pair_failed', { gameId: game.id, gameType: game.gameType, reason: 'code_invalid' });
      return send(res, 400, { error: 'El codi de la TV no és vàlid o ha caducat', code: 'tv_code_invalid' });
    }
    log.info('tv.paired', { gameId: game.id, gameType: game.gameType });
    return send(res, 200, { paired: true });
  }
  if (action === 'lyrics/prefetch') return send(res, 200, await service.prefetchLyricsFor(game, await body(req), organizer));
  if (action === 'hitster/round') return send(res, 200, await service.startHitsterRound(game, organizer));
  if (action === 'hitster/resolve' || action === 'hitster/validate')
    return send(res, 200, await service.resolveHitsterAnswer(game, await body(req)));
  if (action === 'hitster/reveal') return send(res, 200, await service.revealHitsterRound(game));
  if (action === 'hitster/confirm') return send(res, 200, await service.confirmHitsterRound(game));
  if (action === 'hitster/data/edit') return send(res, 200, await service.editHitsterCustomData(game, await body(req)));
  if (action === 'hitster/data/confirm') return send(res, 200, await service.confirmHitsterCustomData(game, await body(req)));
  if (action === 'hitster/ledger') return send(res, 200, await service.setHitsterCorrectColor(game, await body(req)));
  if (action === 'lyrics/offset') return send(res, 200, await service.setLyricsOffset(game, await body(req)));
  if (action === 'karaoke/play') {
    const result = await karaoke.play(game, organizer);
    return send(res, 200, tvOrganizer ? await service.getGameView(game, 'screen', { tv: true }) : result);
  }
  if (action === 'start') return send(res, 200, await service.startGame(game, await body(req), organizer));
  if (action === 'playlist') return send(res, 200, await service.changePlaylist(game, await body(req)));
  if (organizerActions[action]) {
    const result = await organizerActions[action](game, action === 'device' ? await body(req) : {}, organizer);
    // A la TV se li retorna la vista de pantalla: la d'administració inclou les cançons encara no revelades.
    return send(res, 200, tvOrganizer ? await service.getGameView(game, 'screen', { tv: true }) : result);
  }
  return false;
}
module.exports = { handle };
