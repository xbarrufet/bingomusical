// Mode local: usuaris i contrasenya propis (SQLite). El servidor el serveix com a /admin-home.js quan BINGO_MODE=local.
// Sessió amb token opac enviat com a Bearer, igual que en mode supabase. La pantalla d'inici és a admin/organizer-home.js.
import { createOrganizerMode, clearToken, storeToken } from '/js/admin/organizer-home.js';
import { api, json } from '/js/core/api.js';

async function authenticate(path, username, password) {
  const result = await api(path, json({ username, password }));
  storeToken(result.token);
  return { confirmed: true };
}

const provider = {
  identityLabel: 'Usuari',
  identityType: 'text',
  identityAutocomplete: 'username',
  missingFieldsMessage: 'Cal omplir l’usuari i la contrasenya',
  signupOpen: async () => { try { return Boolean((await api('/api/auth/config')).signupOpen); } catch { return false; } },
  signIn: (username, password) => authenticate('/api/auth/login', username, password),
  signUp: (username, password) => authenticate('/api/auth/register', username, password),
  logout: async () => { try { await api('/api/auth/logout', { method: 'POST' }); } catch {} clearToken(); }
};
const { authLoadingEnabled, restoreOAuthSession, home } = createOrganizerMode(provider);
export const isLocalMode = true;
export { authLoadingEnabled, restoreOAuthSession, home };
