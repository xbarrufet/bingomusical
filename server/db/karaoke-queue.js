// Cua de peticions de Karaoke. Mateix patró dual que la resta del repositori: Supabase si hi és, memòria si no.
// La cua pendent es manté carregada a `game.karaokeQueue` (ordenada) perquè `publicGame` sigui síncron.
// Les operacions que poden competir (afegir, prendre la primera) són atòmiques: en memòria perquè són síncrones i a
// Supabase perquè s'executen com a funcions SQL (`karaoke_enqueue`, `karaoke_take_next`).
const crypto = require('crypto');
const { supabase, supabaseConfigured } = require('./supabase');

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
  if (!supabaseConfigured) {
    game.karaokeQueue ||= [];
    return game.karaokeQueue;
  }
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
  if (!supabaseConfigured) {
    const queue = (game.karaokeQueue ||= []);
    if (participantId && queue.some(item => item.participantId === participantId)) return { status: 'duplicate' };
    if (queue.length >= KARAOKE_MAX_QUEUE) return { status: 'full' };
    game.karaokeSeq = (game.karaokeSeq || 0) + 1;
    const item = { id: crypto.randomUUID(), participantId, name, song, position: game.karaokeSeq, status: 'pending' };
    queue.push(item);
    return { status: 'ok', item };
  }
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
  if (!supabaseConfigured) {
    const queue = (game.karaokeQueue ||= []);
    const index = queue.findIndex(item => item.id === requestId);
    if (index < 0) return (game.drawn || []).some(song => song.requestId === requestId) ? 'started' : 'not_found';
    if (participantId && queue[index].participantId !== participantId) return 'forbidden';
    queue.splice(index, 1);
    return 'ok';
  }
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
  if (!supabaseConfigured) {
    const item = (game.karaokeQueue ||= []).shift();
    return item || null;
  }
  const { data, error } = await supabase.rpc('karaoke_take_next', { p_game_id: game.id });
  if (error) throw error;
  await loadQueue(game);
  return data?.id ? fromRow(data) : null;
}

// Torna una petició a la cua, a la seva posició (quan Spotify no ha pogut reproduir-la).
async function restoreRequest(game, item) {
  // Si el jugador ja n'ha demanat una altra mentrestant, aquesta es descarta (només una per jugador).
  if (!supabaseConfigured) {
    const queue = (game.karaokeQueue ||= []);
    if (item.participantId && queue.some(other => other.participantId === item.participantId)) return;
    queue.push({ ...item, status: 'pending' });
    queue.sort((a, b) => a.position - b.position);
    return;
  }
  const { error } = await supabase.from('karaoke_requests').update({ status: 'pending' }).eq('id', item.id).eq('status', 'playing');
  if (error && error.code !== '23505') throw error;
  await loadQueue(game);
}

module.exports = { KARAOKE_MAX_QUEUE, loadQueue, enqueueRequest, cancelRequest, takeNextRequest, restoreRequest };
