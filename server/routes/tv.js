// Sessions de Smart TV (públiques: la TV no té sessió d'organitzador, s'identifica amb el seu secret).
const { findGame } = require('../db/repositories');
const { createTvSession, getTvSession, deleteTvSession } = require('../db/tv-sessions');
const { send } = require('../response');

async function handle(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean);
  if (parts[2] !== 'sessions') return false;
  if (req.method === 'POST' && parts.length === 3) {
    const session = await createTvSession();
    return send(
      res,
      201,
      { sessionId: session.id, secret: session.secret, code: session.code, expiresAt: session.expiresAt },
      { 'Cache-Control': 'no-store' }
    );
  }
  if (req.method === 'GET' && parts.length === 4) {
    const noStore = { 'Cache-Control': 'no-store' };
    const session = await getTvSession(parts[3], req.headers['x-tv-secret']);
    if (!session) return send(res, 200, { status: 'expired' }, noStore);
    if (!session.gameId) return send(res, 200, { status: 'pending', code: session.code, expiresAt: session.expiresAt }, noStore);
    const game = await findGame(session.gameId);
    // Una partida acabada conserva la vinculació en només lectura perquè la TV pugui mostrar els resultats.
    if (!game) {
      await deleteTvSession(session.id);
      return send(res, 200, { status: 'expired' }, noStore);
    }
    return send(res, 200, { status: game.status === 'finished' ? 'finished' : 'paired', gameId: game.id }, noStore);
  }
  return false;
}
module.exports = { handle };
