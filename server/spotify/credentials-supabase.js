// Magatzem de credencials de Spotify del mode supabase: taules `spotify_credentials` i `spotify_connections` a Postgres.
// `ownerId` és un identificador opac (l'id de l'organitzador). La lògica és a credentials-common.js.
const { supabase, supabaseConfigured } = require('../db/supabase');
const { createCredentialsStore } = require('./credentials-common');

const check = result => {
  if (result.error) throw result.error;
  return result.data || null;
};

const storage = {
  available: () => supabaseConfigured,
  async getCredentialsRow(ownerId) {
    return check(
      await supabase.from('spotify_credentials').select('client_id, client_secret_encrypted').eq('organizer_id', ownerId).maybeSingle()
    );
  },
  async getConnectionRow(ownerId) {
    return check(await supabase.from('spotify_connections').select('refresh_token_encrypted').eq('organizer_id', ownerId).maybeSingle());
  },
  async upsertCredentials(ownerId, clientId, encryptedSecret) {
    check(
      await supabase
        .from('spotify_credentials')
        .upsert(
          { organizer_id: ownerId, client_id: clientId, client_secret_encrypted: encryptedSecret, updated_at: new Date().toISOString() },
          { onConflict: 'organizer_id' }
        )
    );
  },
  async deleteCredentialsRow(ownerId) {
    check(await supabase.from('spotify_credentials').delete().eq('organizer_id', ownerId));
  },
  async deleteConnectionRow(ownerId) {
    check(await supabase.from('spotify_connections').delete().eq('organizer_id', ownerId));
  },
  async upsertConnection(ownerId, { refreshTokenEncrypted, spotifyUserId, scopes }) {
    const now = new Date().toISOString();
    check(
      await supabase.from('spotify_connections').upsert(
        {
          organizer_id: ownerId,
          spotify_user_id: spotifyUserId,
          refresh_token_encrypted: refreshTokenEncrypted,
          scopes,
          connected_at: now,
          updated_at: now
        },
        { onConflict: 'organizer_id' }
      )
    );
  },
  async updateRefreshToken(ownerId, encryptedToken) {
    check(
      await supabase
        .from('spotify_connections')
        .update({ refresh_token_encrypted: encryptedToken, updated_at: new Date().toISOString() })
        .eq('organizer_id', ownerId)
    );
  }
};

module.exports = createCredentialsStore(storage);
