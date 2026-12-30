// Magatzem de credencials de Spotify del mode local: taules `spotify_credentials` i `spotify_connections` a SQLite.
// Els secrets arriben xifrats (credentials-common.js); aquí només es desen. `ownerId` és l'id de l'usuari.
const sqlite = require('../db/sqlite');
const { createCredentialsStore } = require('./credentials-common');

const db = () => sqlite.open();

const storage = {
  available: () => true,
  async getCredentialsRow(ownerId) {
    return db().prepare('SELECT client_id, client_secret_encrypted FROM spotify_credentials WHERE organizer_id = ?').get(ownerId) || null;
  },
  async getConnectionRow(ownerId) {
    return db().prepare('SELECT refresh_token_encrypted FROM spotify_connections WHERE organizer_id = ?').get(ownerId) || null;
  },
  async upsertCredentials(ownerId, clientId, encryptedSecret) {
    db()
      .prepare(
        'INSERT OR REPLACE INTO spotify_credentials (organizer_id, client_id, client_secret_encrypted, updated_at) VALUES (?, ?, ?, ?)'
      )
      .run(ownerId, clientId, encryptedSecret, new Date().toISOString());
  },
  async deleteCredentialsRow(ownerId) {
    db().prepare('DELETE FROM spotify_credentials WHERE organizer_id = ?').run(ownerId);
  },
  async deleteConnectionRow(ownerId) {
    db().prepare('DELETE FROM spotify_connections WHERE organizer_id = ?').run(ownerId);
  },
  async upsertConnection(ownerId, { refreshTokenEncrypted, spotifyUserId, scopes }) {
    const now = new Date().toISOString();
    db()
      .prepare(
        'INSERT OR REPLACE INTO spotify_connections (organizer_id, refresh_token_encrypted, spotify_user_id, scopes, connected_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(ownerId, refreshTokenEncrypted, spotifyUserId, JSON.stringify(scopes || []), now, now);
  },
  async updateRefreshToken(ownerId, encryptedToken) {
    db()
      .prepare('UPDATE spotify_connections SET refresh_token_encrypted = ?, updated_at = ? WHERE organizer_id = ?')
      .run(encryptedToken, new Date().toISOString(), ownerId);
  }
};

module.exports = createCredentialsStore(storage);
