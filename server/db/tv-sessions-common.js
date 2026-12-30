// Peces compartides per les implementacions de sessions de TV (supabase i local): codis, hash del secret i format públic.
const crypto = require('crypto');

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

module.exports = {
  CODE_ALPHABET,
  CODE_LENGTH,
  PENDING_TTL_MS,
  hashSecret,
  normalizeCode,
  generateCode,
  sameHash,
  isExpired,
  fromRow,
  publicSession
};
