const { supabase } = require('../db/supabase');

function createCarreraPublisher(client) {
  const channels = new Map();
  return async function publish(gameId, version) {
    const channelName = `carrera:${String(gameId).toUpperCase()}`;
    let entry = channels.get(channelName);
    if (!entry) {
      const channel = client.channel(channelName);
      entry = { channel, ready: null };
      entry.ready = new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Supabase Realtime no ha connectat')), 5000);
        channel.subscribe(status => {
          if (status === 'SUBSCRIBED') {
            clearTimeout(timeout);
            resolve(true);
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
            clearTimeout(timeout);
            reject(new Error(`Supabase Realtime: ${status}`));
          }
        });
      }).catch(async error => {
        channels.delete(channelName);
        await client.removeChannel(channel);
        throw error;
      });
      channels.set(channelName, entry);
    }
    await entry.ready;
    const result = await entry.channel.send({ type: 'broadcast', event: 'state-change', payload: { version, publishedAt: Date.now() } });
    if (result !== 'ok') throw new Error(`Supabase Realtime no ha publicat l’estat (${result})`);
    return true;
  };
}

const publishWithSupabase = supabase ? createCarreraPublisher(supabase) : async () => false;

module.exports = { publishCarreraChange: publishWithSupabase, createCarreraPublisher };
