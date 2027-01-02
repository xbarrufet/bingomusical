const { supabase } = require('./supabase');
const { carreraStates } = require('../state');

const keyOf = gameId => String(gameId || '').toUpperCase();
const copy = value => (value ? structuredClone(value) : null);

async function getCarreraState(gameId) {
  const key = keyOf(gameId);
  if (!supabase) {
    const row = carreraStates.get(key);
    return row ? { version: row.version, state: copy(row.state) } : null;
  }
  const { data, error } = await supabase.from('carrera_game_state').select('version,state').eq('game_id', key).maybeSingle();
  if (error) throw error;
  return data ? { version: Number(data.version), state: data.state } : null;
}

async function compareAndSwapCarreraState(gameId, expectedVersion, state) {
  const key = keyOf(gameId);
  if (!supabase) {
    const current = carreraStates.get(key);
    if (expectedVersion === -1) {
      if (current) return false;
      carreraStates.set(key, { version: 0, state: copy(state) });
      return true;
    }
    if (!current || current.version !== expectedVersion) return false;
    carreraStates.set(key, { version: current.version + 1, state: copy(state) });
    return true;
  }
  if (expectedVersion === -1) {
    const { error } = await supabase.from('carrera_game_state').insert({ game_id: key, version: 0, state });
    if (error?.code === '23505') return false;
    if (error) throw error;
    return true;
  }
  const { data, error } = await supabase
    .from('carrera_game_state')
    .update({ version: expectedVersion + 1, state, updated_at: new Date().toISOString() })
    .eq('game_id', key)
    .eq('version', expectedVersion)
    .select('game_id')
    .maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

module.exports = { getCarreraState, compareAndSwapCarreraState };
