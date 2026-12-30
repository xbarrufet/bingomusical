const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { isLocal } = require('../mode');

// Mode local: si falten a l'entorn, es generen una vegada i es desen a `secrets.json` al costat de la base SQLite
// (permisos 0600). Amb base en memòria (tests) només viuen mentre dura el procés.
let generated = null;
function localSecrets() {
  if (generated) return generated;
  const { databasePath } = require('../db/sqlite');
  const dbFile = databasePath();
  const file = dbFile === ':memory:' ? null : path.join(path.dirname(dbFile), 'secrets.json');
  let stored = {};
  if (file) {
    try {
      stored = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
      stored = {};
    }
  }
  const fresh = {
    SPOTIFY_TOKEN_ENCRYPTION_KEY: stored.SPOTIFY_TOKEN_ENCRYPTION_KEY || crypto.randomBytes(32).toString('base64url'),
    SPOTIFY_STATE_SECRET: stored.SPOTIFY_STATE_SECRET || crypto.randomBytes(32).toString('base64url')
  };
  if (file && (!stored.SPOTIFY_TOKEN_ENCRYPTION_KEY || !stored.SPOTIFY_STATE_SECRET)) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(fresh), { mode: 0o600 });
    fs.chmodSync(file, 0o600);
  }
  generated = fresh;
  return generated;
}

// Claus dedicades: de l'entorn i, només en mode local, generades. Cap fallback a altres secrets.
function requiredKey(name) {
  const value = process.env[name] || (isLocal ? localSecrets()[name] : '');
  if (!value) throw new Error(`Falta ${name} a la configuració del servidor`);
  return value;
}
function encryptionKey() {
  return crypto.createHash('sha256').update(requiredKey('SPOTIFY_TOKEN_ENCRYPTION_KEY')).digest();
}
function stateKey() {
  return requiredKey('SPOTIFY_STATE_SECRET');
}

function encrypt(value) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return ['v1', iv.toString('base64url'), cipher.getAuthTag().toString('base64url'), encrypted.toString('base64url')].join('.');
}

function decrypt(value) {
  const [version, ivText, tagText, encryptedText] = String(value || '').split('.');
  if (version !== 'v1' || !ivText || !tagText || !encryptedText) throw new Error('Secret de Spotify invàlid');
  const decipher = crypto.createDecipheriv('aes-256-gcm', encryptionKey(), Buffer.from(ivText, 'base64url'));
  decipher.setAuthTag(Buffer.from(tagText, 'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(encryptedText, 'base64url')), decipher.final()]).toString('utf8');
}

function signState(payload) {
  const encoded = Buffer.from(JSON.stringify({ ...payload, exp: Date.now() + 10 * 60 * 1000 }), 'utf8').toString('base64url');
  const signature = crypto.createHmac('sha256', stateKey()).update(encoded).digest('base64url');
  return `${encoded}.${signature}`;
}

function verifyState(value) {
  const [encoded, signature] = String(value || '').split('.');
  if (!encoded || !signature) throw new Error('Estat OAuth invàlid');
  const expected = crypto.createHmac('sha256', stateKey()).update(encoded).digest();
  const actual = Buffer.from(signature, 'base64url');
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) throw new Error('Estat OAuth invàlid');
  const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
  if (!payload.organizerId || !payload.exp || payload.exp < Date.now()) throw new Error('Estat OAuth caducat');
  return payload;
}

module.exports = { encrypt, decrypt, signState, verifyState };
