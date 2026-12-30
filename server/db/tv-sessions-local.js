// Sessions de Smart TV (implementació local): Map en memòria (state.js) i, en mode simple, també a SQLite perquè una
// TV vinculada sobrevisqui a un reinici. Només es guarda el hash del secret.
const crypto = require('crypto');
const { tvSessions } = require('../state');
const { isSimple } = require('../mode');
const { PENDING_TTL_MS, hashSecret, normalizeCode, generateCode, sameHash, isExpired, publicSession } = require('./tv-sessions-common');

const store = isSimple ? require('./sqlite') : null;
if (store) {
  store.purgeTvSessions();
  for (const session of store.loadTvSessions()) tvSessions.set(session.id, session);
}

async function purgeExpired() {
  const now = Date.now();
  for (const [id, session] of tvSessions) if (isExpired(session, now)) tvSessions.delete(id);
  if (store) store.purgeTvSessions(now);
}

// Crea una sessió pendent. Retorna el secret en clar una sola vegada; mai es persisteix.
async function createTvSession() {
  await purgeExpired();
  const secret = crypto.randomBytes(32).toString('hex');
  for (let attempt = 0; attempt < 8; attempt++) {
    const session = {
      id: crypto.randomUUID(),
      pairCode: generateCode(),
      secretHash: hashSecret(secret),
      gameId: null,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + PENDING_TTL_MS).toISOString()
    };
    if ([...tvSessions.values()].some(item => item.pairCode === session.pairCode)) continue;
    tvSessions.set(session.id, session);
    if (store) store.saveTvSession(session);
    return { ...publicSession(session), secret };
  }
  throw new Error('No s’ha pogut generar un codi de vinculació');
}

async function deleteTvSession(id) {
  tvSessions.delete(id);
  if (store) store.deleteTvSession(id);
}

// Retorna la sessió si l'id i el secret coincideixen i no ha caducat; si ha caducat, l'esborra.
async function getTvSession(id, secret) {
  if (!id || !secret) return null;
  const session = tvSessions.get(String(id));
  if (!session || !sameHash(session.secretHash, hashSecret(secret))) return null;
  if (isExpired(session)) {
    await deleteTvSession(session.id);
    return null;
  }
  return publicSession(session);
}

// Vincula la sessió pendent amb aquest codi a una partida. Retorna null si el codi no existeix, ha caducat o ja està vinculat.
async function pairTvSession(code, gameId) {
  const normalized = normalizeCode(code);
  if (!normalized) return null;
  const session = [...tvSessions.values()].find(item => item.pairCode === normalized && !item.gameId);
  if (!session) return null;
  if (isExpired(session)) {
    await deleteTvSession(session.id);
    return null;
  }
  session.gameId = gameId;
  session.pairCode = null;
  session.expiresAt = null;
  if (store) store.saveTvSession(session);
  return publicSession(session);
}

module.exports = { createTvSession, getTvSession, pairTvSession, deleteTvSession };
