// Sessions de Smart TV: una TV es vincula a una partida amb un codi curt i rep un secret que actua com a token de control.
// Mateix patró dual que les partides: Supabase si hi és, i en memòria si no. Només es guarda el hash del secret.
const crypto = require('crypto');
const { tvSessions } = require('../state');
const { supabase, supabaseConfigured } = require('./supabase');

// Sense caràcters ambigus: 0 O 1 I L.
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 6;
const PENDING_TTL_MS = 10 * 60 * 1000;

const hashSecret = secret =>
  crypto
    .createHash('sha256')
    .update(String(secret || ''))
    .digest('hex');
const normalizeCode = code =>
  String(code || '')
    .trim()
    .toUpperCase();
function generateCode() {
  let code = '';
  for (let index = 0; index < CODE_LENGTH; index++) code += CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
  return code;
}
function sameHash(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}
const isExpired = (session, now = Date.now()) => Boolean(session.expiresAt && new Date(session.expiresAt).getTime() <= now);
const fromRow = row =>
  row && {
    id: row.id,
    pairCode: row.pair_code,
    secretHash: row.secret_hash,
    gameId: row.game_id,
    createdAt: row.created_at,
    expiresAt: row.expires_at
  };
const publicSession = session => ({ id: session.id, code: session.pairCode, gameId: session.gameId, expiresAt: session.expiresAt });

async function purgeExpired() {
  const now = Date.now();
  if (!supabaseConfigured) {
    for (const [id, session] of tvSessions) if (isExpired(session, now)) tvSessions.delete(id);
    return;
  }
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
    if (!supabaseConfigured) {
      if ([...tvSessions.values()].some(item => item.pairCode === session.pairCode)) continue;
      tvSessions.set(session.id, session);
      return { ...publicSession(session), secret };
    }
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
  if (!supabaseConfigured) {
    tvSessions.delete(id);
    return;
  }
  const { error } = await supabase.from('tv_sessions').delete().eq('id', id);
  if (error) throw error;
}

// Retorna la sessió si l'id i el secret coincideixen i no ha caducat; si ha caducat, l'esborra.
async function getTvSession(id, secret) {
  if (!id || !secret) return null;
  let session;
  if (!supabaseConfigured) session = tvSessions.get(String(id));
  else {
    const { data, error } = await supabase.from('tv_sessions').select('*').eq('id', String(id)).maybeSingle();
    if (error) {
      if (error.code === '22P02') return null;
      throw error;
    }
    session = fromRow(data);
  }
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
  if (!supabaseConfigured) {
    const session = [...tvSessions.values()].find(item => item.pairCode === normalized && !item.gameId);
    if (!session) return null;
    if (isExpired(session, now.getTime())) {
      tvSessions.delete(session.id);
      return null;
    }
    session.gameId = gameId;
    session.pairCode = null;
    session.expiresAt = null;
    return publicSession(session);
  }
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

module.exports = { CODE_ALPHABET, CODE_LENGTH, PENDING_TTL_MS, createTvSession, getTvSession, pairTvSession, deleteTvSession };
