// Lògica comuna de credencials de Spotify per propietari (organitzador/usuari): validació, xifratge, invalidació de la
// connexió en canviar credencials, estat i `state` d'OAuth signat. Cada mode només aporta el magatzem (`storage`):
//   available(), getCredentialsRow(ownerId), getConnectionRow(ownerId), upsertCredentials(ownerId, clientId, encryptedSecret),
//   deleteCredentialsRow(ownerId), deleteConnectionRow(ownerId), upsertConnection(ownerId, { refreshTokenEncrypted, spotifyUserId, scopes }),
//   updateRefreshToken(ownerId, encryptedToken)
const { encrypt, decrypt, signState, verifyState } = require('./secrets');
const { spotifyRedirectUri } = require('./config');

function credentialsError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function createCredentialsStore(storage) {
  const dropListeners = [];
  // Permet a spotify.js oblidar el token d'accés en memòria quan es desconnecta un propietari.
  const onConnectionDropped = listener => dropListeners.push(listener);

  // Credencials amb el secret desxifrat; només per al backend. Retorna null si no n'hi ha.
  async function getCredentials(ownerId) {
    if (!ownerId || !storage.available()) return null;
    const row = await storage.getCredentialsRow(ownerId);
    if (!row) return null;
    try {
      return { clientId: row.client_id, clientSecret: decrypt(row.client_secret_encrypted) };
    } catch (error) {
      if (String(error.message).startsWith('Falta ')) throw credentialsError(error.message, 500);
      throw credentialsError('No s’han pogut llegir les credencials de Spotify guardades. Torna-les a introduir.', 409);
    }
  }

  async function getRefreshToken(ownerId) {
    const row = await storage.getConnectionRow(ownerId);
    if (!row) throw new Error('Connecta primer el compte de Spotify');
    return decrypt(row.refresh_token_encrypted);
  }

  // Primera connexió (callback d'OAuth).
  async function saveConnection(ownerId, refreshToken, { spotifyUserId = null, scopes = [] } = {}) {
    await storage.upsertConnection(ownerId, { refreshTokenEncrypted: encrypt(refreshToken), spotifyUserId, scopes });
  }

  // Spotify pot rotar el refresh token en renovar l'access token.
  async function rotateRefreshToken(ownerId, refreshToken) {
    await storage.updateRefreshToken(ownerId, encrypt(refreshToken));
  }

  async function dropConnection(ownerId) {
    dropListeners.forEach(listener => listener(ownerId));
    await storage.deleteConnectionRow(ownerId);
  }

  async function status(ownerId) {
    const base = { configured: false, authenticated: false, redirectUri: spotifyRedirectUri(), clientId: null };
    if (!ownerId || !storage.available()) return base;
    const [credentials, connection] = await Promise.all([storage.getCredentialsRow(ownerId), storage.getConnectionRow(ownerId)]);
    return { ...base, configured: Boolean(credentials), clientId: credentials?.client_id || null, authenticated: Boolean(connection) };
  }

  // `validate(credentials)` comprova les credencials contra Spotify i llança si no són vàlides.
  async function saveCredentials(ownerId, input = {}, validate) {
    if (!ownerId || !storage.available()) throw credentialsError('Cal iniciar sessió com a organitzador', 401);
    const clientId = String(input.clientId || '').trim();
    const clientSecret = String(input.clientSecret || '').trim();
    if (!clientId) throw credentialsError('Falta el Client ID de Spotify');
    const existing = await storage.getCredentialsRow(ownerId);
    const sameClient = existing?.client_id === clientId;
    if (!clientSecret) {
      if (sameClient) return { configured: true, clientId };
      throw credentialsError('Falta el Client Secret de Spotify');
    }
    await validate({ clientId, clientSecret });
    let encrypted;
    try {
      encrypted = encrypt(clientSecret);
    } catch (error) {
      throw credentialsError(error.message, 500);
    }
    await storage.upsertCredentials(ownerId, clientId, encrypted);
    if (existing && !sameClient) await dropConnection(ownerId);
    return { configured: true, clientId };
  }

  async function deleteCredentials(ownerId) {
    if (!ownerId || !storage.available()) throw credentialsError('Cal iniciar sessió com a organitzador', 401);
    await storage.deleteCredentialsRow(ownerId);
    await dropConnection(ownerId);
    return { configured: false };
  }

  function createOAuthState(ownerId, returnTo) {
    return signState({ organizerId: ownerId, returnTo: String(returnTo || '/').startsWith('/') ? returnTo : '/' });
  }
  // Valida l'state del callback i retorna { ownerId, returnTo }; llança si és invàlid o caducat.
  function consumeOAuthState(value) {
    const payload = verifyState(value);
    return { ownerId: payload.organizerId, returnTo: payload.returnTo || '/' };
  }

  return {
    onConnectionDropped,
    getCredentials,
    getRefreshToken,
    saveConnection,
    rotateRefreshToken,
    status,
    saveCredentials,
    deleteCredentials,
    createOAuthState,
    consumeOAuthState
  };
}

module.exports = { createCredentialsStore, credentialsError };
