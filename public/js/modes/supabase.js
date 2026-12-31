// Mode supabase: login amb Supabase Auth (Google i correu/contrasenya). El servidor el serveix com a /admin-home.js quan BINGO_MODE=supabase.
// supabase-js només es descarrega quan hi ha un login en curs. La pantalla d'inici és a admin/organizer-home.js.
import { createOrganizerMode, clearToken, storeToken } from '/js/admin/organizer-home.js';
import { api } from '/js/core/api.js';
import { loadScript } from '/js/core/dom.js';
import { adminUrl, isAdminEntry } from '/js/core/env.js';

const ensureSupabaseLib = () => window.supabase?.createClient ? Promise.resolve() : loadScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2');
async function restoreOAuthSession() { const fragment = new URLSearchParams(location.hash.replace(/^#/, '')); const token = fragment.get('access_token'); if (!token || !isAdminEntry) return; storeToken(token); history.replaceState({}, document.title, `${location.pathname}${location.search}`); }
function authClient(config) { if (!config.configured || !window.supabase?.createClient) throw new Error('L\'autenticació no està configurada'); return window.supabase.createClient(config.url, config.publishableKey, { auth: { flowType: 'implicit', persistSession: false } }); }
function authErrorMessage(error) { const m = String(error?.message || ''); if (/invalid login credentials/i.test(m)) return 'Correu o contrasenya incorrectes'; if (/already registered/i.test(m)) return 'Aquest correu ja està registrat'; if (/email not confirmed/i.test(m)) return 'Cal confirmar el correu abans d\'entrar'; if (/password/i.test(m) && /(least|short|weak)/i.test(m)) return 'La contrasenya és massa feble (mínim 6 caràcters)'; if (/valid email|invalid.*email/i.test(m)) return 'El correu no és vàlid'; return m || 'Error d\'autenticació'; }
async function signInWithEmail(email, password) { await ensureSupabaseLib(); const client = authClient(await api('/api/auth/config')); const { data, error } = await client.auth.signInWithPassword({ email, password }); if (error) throw new Error(authErrorMessage(error)); storeToken(data.session.access_token); return { confirmed: true }; }
async function signUpWithEmail(email, password) { await ensureSupabaseLib(); const client = authClient(await api('/api/auth/config')); const { data, error } = await client.auth.signUp({ email, password }); if (error) throw new Error(authErrorMessage(error)); if (!data.session) return { confirmed: false }; storeToken(data.session.access_token); return { confirmed: true }; }
async function signInWithGoogle() { await ensureSupabaseLib(); const config = await api('/api/auth/config'); if (!config.configured || !window.supabase?.createClient) throw new Error('Google Auth no està configurat'); const client = window.supabase.createClient(config.url, config.publishableKey, { auth: { flowType: 'implicit', persistSession: false } }); const result = await client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${location.origin}${adminUrl()}` } }); if (result.error) throw result.error; }

const provider = {
  identityLabel: 'Correu',
  identityType: 'email',
  identityAutocomplete: 'email',
  missingFieldsMessage: 'Cal omplir el correu i la contrasenya',
  signupOpen: async () => true,
  signIn: signInWithEmail,
  signUp: signUpWithEmail,
  google: signInWithGoogle,
  restoreOAuthSession,
  logout: async () => clearToken()
};
const { authLoadingEnabled, home } = createOrganizerMode(provider);
export const isLocalMode = false;
export { authLoadingEnabled, restoreOAuthSession, home };
