// Cua de peticions de Karaoke (implementació Supabase).
// La cua pendent es manté carregada a `game.karaokeQueue` (ordenada) perquè `publicGame` sigui síncron.
// Les operacions que poden competir (afegir, prendre la primera) són atòmiques: s'executen com a funcions SQL
// (`karaoke_enqueue`, `karaoke_take_next`).
const { supabase } = require('./supabase');

const { KARAOKE_MAX_QUEUE } = require('../config');

const fromRow = row =>
  row && {
    id: row.id,
    participantId: row.participant_id || null,
    name: row.requester_name,
    song: row.song_snapshot,
    position: Number(row.position),
    status: row.status
  };

// Recarrega la cua pendent de la partida i la deixa a `game.karaokeQueue`.
async function loadQueue(game) {
  const { data, error } = await supabase
    .from('karaoke_requests')
    .select('*')
    .eq('game_id', game.id)
    .eq('status', 'pending')
    .order('position');
  if (error) throw error;
  game.karaokeQueue = (data || []).map(fromRow);
  return game.karaokeQueue;
}

// Retorna { status: 'ok', item } | { status: 'full' } | { status: 'duplicate' }.
async function enqueueRequest(game, { participantId = null, name, song }) {
  const { data, error } = await supabase.rpc('karaoke_enqueue', {
    p_game_id: game.id,
    p_participant_id: participantId,
    p_name: name,
    p_song: song,
    p_max: KARAOKE_MAX_QUEUE
  });
  if (error) throw error;
  await loadQueue(game);
  return data.status === 'ok'
    ? {
        status: 'ok',
        item: game.karaokeQueue.find(item => item.id === data.id) || { id: data.id, participantId, name, song, position: data.position }
      }
    : { status: data.status };
}

// Cancel·la una petició pendent. `participantId` restringeix a les pròpies d'un jugador (null = organitzador).
// Retorna 'ok' | 'not_found' | 'forbidden' | 'started'.
async function cancelRequest(game, requestId, participantId = null) {
  const { data: row, error } = await supabase.from('karaoke_requests').select('*').eq('id', requestId).eq('game_id', game.id).maybeSingle();
  if (error) throw error;
  if (!row || row.status === 'cancelled') return 'not_found';
  if (row.status === 'playing') return 'started';
  if (participantId && row.participant_id !== participantId) return 'forbidden';
  const result = await supabase
    .from('karaoke_requests')
    .update({ status: 'cancelled' })
    .eq('id', requestId)
    .eq('status', 'pending')
    .select('id');
  if (result.error) throw result.error;
  await loadQueue(game);
  return result.data?.length ? 'ok' : 'started';
}

// Pren la primera petició pendent (queda com a «sonant») o retorna null si la cua és buida.
async function takeNextRequest(game) {
  const { data, error } = await supabase.rpc('karaoke_take_next', { p_game_id: game.id });
  if (error) throw error;
  await loadQueue(game);
  return data?.id ? fromRow(data) : null;
}

// Torna una petició a la cua, a la seva posició (quan Spotify no ha pogut reproduir-la).
async function restoreRequest(game, item) {
  // Si el jugador ja n'ha demanat una altra mentrestant, aquesta es descarta (només una per jugador).
  const { error } = await supabase.from('karaoke_requests').update({ status: 'pending' }).eq('id', item.id).eq('status', 'playing');
  if (error && error.code !== '23505') throw error;
  await loadQueue(game);
}

module.exports = { loadQueue, enqueueRequest, cancelRequest, takeNextRequest, restoreRequest };
