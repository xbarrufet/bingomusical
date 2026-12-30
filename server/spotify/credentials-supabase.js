// COSTURA SUBSTITUÏBLE: on es guarden les credencials de Spotify, el refresh token i l'state d'OAuth.
// Versió Supabase: credencials per organitzador xifrades a la BD. `ownerId` és un identificador opac.
const { supabase, supabaseConfigured } = require('../db/supabase');
const { encrypt, decrypt, signState, verifyState } = require('./secrets');
const { spotifyRedirectUri } = require('./config');

const dropListeners = [];
// Permet a spotify.js oblidar el token d'accés en memòria quan es desconnecta un propietari.
function onConnectionDropped(listener) {
  dropListeners.push(listener);
}
function credentialsError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

// Credencials amb el secret desxifrat; només per al backend. Retorna null si no n'hi ha.
async function getCredentials(ownerId) {
  if (!ownerId || !supabaseConfigured) return null;
  const result = await supabase
    .from('spotify_credentials')
    .select('client_id, client_secret_encrypted')
    .eq('organizer_id', ownerId)
    .maybeSingle();
  if (result.error) throw result.error;
  if (!result.data) return null;
  try {
    return { clientId: result.data.client_id, clientSecret: decrypt(result.data.client_secret_encrypted) };
  } catch (error) {
    if (String(error.message).startsWith('Falta ')) throw credentialsError(error.message, 500);
    throw credentialsError('No s’han pogut llegir les credencials de Spotify guardades. Torna-les a introduir.', 409);
  }
}

async function getRefreshToken(ownerId) {
  const connection = await supabase.from('spotify_connections').select('refresh_token_encrypted').eq('organizer_id', ownerId).maybeSingle();
  if (connection.error) throw connection.error;
  if (!connection.data) throw new Error('Connecta primer el compte de Spotify');
  return decrypt(connection.data.refresh_token_encrypted);
}

// Primera connexió (callback d'OAuth).
async function saveConnection(ownerId, refreshToken, { spotifyUserId = null, scopes = [] } = {}) {
  const now = new Date().toISOString();
  const connection = await supabase.from('spotify_connections').upsert(
    {
      organizer_id: ownerId,
      spotify_user_id: spotifyUserId,
      refresh_token_encrypted: encrypt(refreshToken),
      scopes,
      connected_at: now,
      updated_at: now
    },
    { onConflict: 'organizer_id' }
  );
  if (connection.error) throw connection.error;
}

// Spotify pot rotar el refresh token en renovar l'access token.
async function rotateRefreshToken(ownerId, refreshToken) {
  const updated = await supabase
    .from('spotify_connections')
    .update({ refresh_token_encrypted: encrypt(refreshToken), updated_at: new Date().toISOString() })
    .eq('organizer_id', ownerId);
  if (updated.error) throw updated.error;
}

async function dropConnection(ownerId) {
  dropListeners.forEach(listener => listener(ownerId));
  const removed = await supabase.from('spotify_connections').delete().eq('organizer_id', ownerId);
  if (removed.error) throw removed.error;
}

async function status(ownerId) {
  const base = { configured: false, authenticated: false, redirectUri: spotifyRedirectUri(), clientId: null };
  if (!ownerId || !supabaseConfigured) return base;
  const [credentials, connection] = await Promise.all([
    supabase.from('spotify_credentials').select('client_id').eq('organizer_id', ownerId).maybeSingle(),
    supabase.from('spotify_connections').select('organizer_id').eq('organizer_id', ownerId).maybeSingle()
  ]);
  if (credentials.error) throw credentials.error;
  if (connection.error) throw connection.error;
  return {
    ...base,
    configured: Boolean(credentials.data),
    clientId: credentials.data?.client_id || null,
    authenticated: Boolean(connection.data)
  };
}

// `validate(credentials)` comprova les credencials contra Spotify i llança si no són vàlides.
async function saveCredentials(ownerId, input = {}, validate) {
  if (!ownerId || !supabaseConfigured) throw credentialsError('Cal iniciar sessió com a organitzador', 401);
  const clientId = String(input.clientId || '').trim();
  const clientSecret = String(input.clientSecret || '').trim();
  if (!clientId) throw credentialsError('Falta el Client ID de Spotify');
  const existing = await supabase.from('spotify_credentials').select('client_id').eq('organizer_id', ownerId).maybeSingle();
  if (existing.error) throw existing.error;
  const sameClient = existing.data?.client_id === clientId;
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
  const saved = await supabase
    .from('spotify_credentials')
    .upsert(
      { organizer_id: ownerId, client_id: clientId, client_secret_encrypted: encrypted, updated_at: new Date().toISOString() },
      { onConflict: 'organizer_id' }
    );
  if (saved.error) throw saved.error;
  if (existing.data && !sameClient) await dropConnection(ownerId);
  return { configured: true, clientId };
}

async function deleteCredentials(ownerId) {
  if (!ownerId || !supabaseConfigured) throw credentialsError('Cal iniciar sessió com a organitzador', 401);
  const removed = await supabase.from('spotify_credentials').delete().eq('organizer_id', ownerId);
  if (removed.error) throw removed.error;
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

module.exports = {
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
