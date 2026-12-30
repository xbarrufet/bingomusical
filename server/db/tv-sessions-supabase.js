// Sessions de Smart TV (implementació Supabase): una TV es vincula a una partida amb un codi curt i rep un secret que actua com a token de control. Només es guarda el hash del secret.
const crypto = require('crypto');
const { supabase } = require('./supabase');
const {
  PENDING_TTL_MS,
  hashSecret,
  normalizeCode,
  generateCode,
  sameHash,
  isExpired,
  fromRow,
  publicSession
} = require('./tv-sessions-common');

async function purgeExpired() {
  const now = Date.now();
  const { error } = await supabase.from('tv_sessions').delete().is('game_id', null).lt('expires_at', new Date(now).toISOString());
  if (error) throw error;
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
    const { error } = await supabase.from('tv_sessions').insert({
      id: session.id,
      pair_code: session.pairCode,
      secret_hash: session.secretHash,
      created_at: session.createdAt,
      expires_at: session.expiresAt
    });
    if (!error) return { ...publicSession(session), secret };
    if (error.code !== '23505') throw error;
  }
  throw new Error('No s’ha pogut generar un codi de vinculació');
}

async function deleteTvSession(id) {
  const { error } = await supabase.from('tv_sessions').delete().eq('id', id);
  if (error) throw error;
}

// Retorna la sessió si l'id i el secret coincideixen i no ha caducat; si ha caducat, l'esborra.
async function getTvSession(id, secret) {
  if (!id || !secret) return null;
  const { data, error } = await supabase.from('tv_sessions').select('*').eq('id', String(id)).maybeSingle();
  if (error) {
    if (error.code === '22P02') return null;
    throw error;
  }
  const session = fromRow(data);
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
  const now = new Date();
  const { data, error } = await supabase
    .from('tv_sessions')
    .update({ game_id: gameId, pair_code: null, expires_at: null })
    .eq('pair_code', normalized)
    .is('game_id', null)
    .gt('expires_at', now.toISOString())
    .select()
    .maybeSingle();
  if (error) throw error;
  return data ? publicSession(fromRow(data)) : null;
}

module.exports = { createTvSession, getTvSession, pairTvSession, deleteTvSession };
