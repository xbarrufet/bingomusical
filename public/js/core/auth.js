// Autenticació d'organitzador: la implementa el mode actiu (/admin-home.js) i s'hi registra en carregar-se.
// Així el nucli no depèn del mode (simple o supabase).
export const auth = {
  token: () => null,
  hasOrganizerSession: () => false,
  ensureAdminReady: async () => false
};

export const registerAuth = impl => Object.assign(auth, impl);
