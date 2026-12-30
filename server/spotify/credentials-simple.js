// Mode simple: un sol organitzador. Client ID/Secret i Redirect URI a l'entorn; el refresh token en un
// fitxer local (o SPOTIFY_REFRESH_TOKEN); l'state d'OAuth en memòria. Cap secret es retorna al navegador.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spotifyRedirectUri } = require('./config');

const STATE_TTL_MS = 10 * 60 * 1000;
const pendingStates = new Map();

function tokenFile() {
  return process.env.SPOTIFY_TOKEN_FILE || path.join(__dirname, '..', 'data', 'spotify-token.json');
}
function readStoredToken() {
  try {
    return String(JSON.parse(fs.readFileSync(tokenFile(), 'utf8')).refreshToken || '') || null;
  } catch {
    return null;
  }
}
function currentRefreshToken() {
  return readStoredToken() || String(process.env.SPOTIFY_REFRESH_TOKEN || '').trim() || null;
}
// Escriptura atòmica (fitxer temporal + rename) amb permisos 0600.
function writeStoredToken(refreshToken) {
  const file = tokenFile();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temporary = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(temporary, JSON.stringify({ refreshToken, updatedAt: new Date().toISOString() }), { mode: 0o600 });
  fs.chmodSync(temporary, 0o600);
  fs.renameSync(temporary, file);
}
function envCredentials() {
  const clientId = String(process.env.SPOTIFY_CLIENT_ID || '').trim();
  const clientSecret = String(process.env.SPOTIFY_CLIENT_SECRET || '').trim();
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}
function unsupported() {
  const error = new Error('Les credencials de Spotify es configuren a l’entorn en mode simple');
  error.status = 404;
  throw error;
}

// Funcions de la interfície comuna; `ownerId` s'ignora (organitzador únic).
async function getCredentials() {
  return envCredentials();
}
async function getRefreshToken() {
  const token = currentRefreshToken();
  if (!token) throw new Error('Connecta primer el compte de Spotify');
  return token;
}
async function saveConnection(ownerId, refreshToken) {
  writeStoredToken(refreshToken);
}
async function rotateRefreshToken(ownerId, refreshToken) {
  writeStoredToken(refreshToken);
}
async function dropConnection() {
  try {
    fs.unlinkSync(tokenFile());
  } catch {}
}
async function status() {
  const credentials = envCredentials();
  // `missing` només porta noms de variables, mai valors.
  const missing = ['SPOTIFY_CLIENT_ID', 'SPOTIFY_CLIENT_SECRET'].filter(name => !String(process.env[name] || '').trim());
  return {
    configured: Boolean(credentials),
    authenticated: Boolean(currentRefreshToken()),
    redirectUri: spotifyRedirectUri(),
    clientId: credentials?.clientId || null,
    missing
  };
}
function onConnectionDropped() {}

function createOAuthState(ownerId, returnTo) {
  const now = Date.now();
  for (const [key, entry] of pendingStates) if (entry.expiresAt < now) pendingStates.delete(key);
  const state = crypto.randomBytes(24).toString('base64url');
  pendingStates.set(state, { ownerId, returnTo: String(returnTo || '/').startsWith('/') ? returnTo : '/', expiresAt: now + STATE_TTL_MS });
  return state;
}
// Un sol ús: l'state s'esborra en consumir-lo. Llança si és desconegut, caducat o reutilitzat.
function consumeOAuthState(value) {
  const entry = pendingStates.get(String(value || ''));
  pendingStates.delete(String(value || ''));
  if (!entry) throw new Error('Estat OAuth invàlid');
  if (entry.expiresAt < Date.now()) throw new Error('Estat OAuth caducat');
  return { ownerId: entry.ownerId, returnTo: entry.returnTo };
}

module.exports = {
  onConnectionDropped,
  getCredentials,
  getRefreshToken,
  saveConnection,
  rotateRefreshToken,
  dropConnection,
  status,
  saveCredentials: unsupported,
  deleteCredentials: unsupported,
  createOAuthState,
  consumeOAuthState
};
