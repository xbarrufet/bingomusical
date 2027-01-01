// Cua de peticions de Karaoke (implementació local). La cua viu dins de la partida (`game.karaokeQueue`), així que
// cada canvi desa la partida (a SQLite en mode local) perquè la cua sobrevisqui a un reinici. Les operacions són
// síncrones, per tant atòmiques.
const crypto = require('crypto');
const { saveGame } = require('./repositories-local');
const { KARAOKE_MAX_QUEUE } = require('../config');

// La cua pendent ja és a `game.karaokeQueue`; només s'assegura que existeix.
async function loadQueue(game) {
  game.karaokeQueue ||= [];
  return game.karaokeQueue;
}

// Retorna { status: 'ok', item } | { status: 'full' } | { status: 'duplicate' }.
async function enqueueRequest(game, { participantId = null, name, song }) {
  const queue = (game.karaokeQueue ||= []);
  if (participantId && queue.some(item => item.participantId === participantId)) return { status: 'duplicate' };
  if (queue.length >= KARAOKE_MAX_QUEUE) return { status: 'full' };
  game.karaokeSeq = (game.karaokeSeq || 0) + 1;
  const item = { id: crypto.randomUUID(), participantId, name, song, position: game.karaokeSeq, status: 'pending' };
  queue.push(item);
  await saveGame(game);
  return { status: 'ok', item };
}

// Cancel·la una petició pendent. `participantId` restringeix a les pròpies d'un jugador (null = organitzador).
// Retorna 'ok' | 'not_found' | 'forbidden' | 'started'.
async function cancelRequest(game, requestId, participantId = null) {
  const queue = (game.karaokeQueue ||= []);
  const index = queue.findIndex(item => item.id === requestId);
  if (index < 0) return (game.rounds || []).some(round => round.extra?.karaoke?.requestId === requestId) ? 'started' : 'not_found';
  if (participantId && queue[index].participantId !== participantId) return 'forbidden';
  queue.splice(index, 1);
  await saveGame(game);
  return 'ok';
}

// Pren la primera petició pendent (queda com a «sonant») o retorna null si la cua és buida.
async function takeNextRequest(game) {
  const item = (game.karaokeQueue ||= []).shift();
  if (item) await saveGame(game);
  return item || null;
}

// Torna una petició a la cua, a la seva posició (quan Spotify no ha pogut reproduir-la).
async function restoreRequest(game, item) {
  const queue = (game.karaokeQueue ||= []);
  // Si el jugador ja n'ha demanat una altra mentrestant, aquesta es descarta (només una per jugador).
  if (item.participantId && queue.some(other => other.participantId === item.participantId)) return;
  queue.push({ ...item, status: 'pending' });
  queue.sort((a, b) => a.position - b.position);
  await saveGame(game);
}

module.exports = { loadQueue, enqueueRequest, cancelRequest, takeNextRequest, restoreRequest };
