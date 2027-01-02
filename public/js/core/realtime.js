import { api } from '/js/core/api.js';

let clientPromise;

function ensureSupabase() {
  if (window.supabase?.createClient) return Promise.resolve();
  if (!clientPromise) {
    clientPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
      script.onload = () => window.supabase?.createClient ? resolve() : reject(new Error('No s’ha pogut carregar Supabase Realtime'));
      script.onerror = () => reject(new Error('No s’ha pogut carregar Supabase Realtime'));
      document.head.append(script);
    });
  }
  return clientPromise;
}

export async function subscribeCarrera(gameId, onChange) {
  const config = await api('/api/auth/config');
  if (!config.configured || !config.url || !config.publishableKey) return null;
  await ensureSupabase();
  const client = window.supabase.createClient(config.url, config.publishableKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
  const channel = client.channel(`carrera:${String(gameId).toUpperCase()}`);
  channel.on('broadcast', { event: 'state-change' }, event => onChange(event.payload || {}));
  channel.subscribe();
  return async () => {
    await client.removeChannel(channel);
    await client.auth.signOut({ scope: 'local' });
  };
}
