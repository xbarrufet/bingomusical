// Ronda: la unitat de joc comuna a tots els jocs. `game.rounds[]` és l'historial i la ronda actual és l'última.
// `status` és l'única font de veritat del revelat: `answering` (sense revelar), `revealed` i, a Hitster, `confirmed`.
// Cada ronda porta la cançó amb una forma única; el que és propi d'un joc (Hitster) va a `extra`.
//   { id, number, playlistNumber|null, song: { spotifyId, uri, title, artist, year, cover, durationMs },
//     startedAt, status, deadlineAt?, timerPausedAt?, extra?: { hitster } }
const crypto = require('crypto');
const { isHitster } = require('./games-catalog');

const currentRound = game => game?.rounds?.at(-1) || null;

// Dades Hitster de la ronda actual (o d'una ronda concreta): pregunta, respostes, solució, estat...
const hitsterOf = round => round?.extra?.hitster || null;
const currentHitster = game => hitsterOf(currentRound(game));

// Ids del catàleg ja jugats a Hitster: es deriven de l'historial.
const usedSoundtrackIds = game =>
  (game.rounds || []).map(round => hitsterOf(round)?.soundtrack?.id).filter(id => id !== undefined && id !== null);

// Una ronda és revelada quan ja no està en `answering` (`revealed` o, a Hitster, `confirmed`).
const isRevealed = round => Boolean(round) && round.status !== 'answering';

function songFrom(song = {}) {
  return {
    spotifyId: song.spotifyId || null,
    uri: song.uri || song.spotifyUri || null,
    title: song.title,
    artist: song.artist,
    year: song.year || null,
    cover: song.cover || song.image || null,
    durationMs: song.durationMs || null
  };
}

// Afegeix una ronda nova; si el joc té temps per cançó (`config.songSeconds`) o es demana explícitament, en fixa el límit.
function startRound(game, { id, song, playlistNumber = null, extra = null, status = 'answering', startedAt = Date.now(), seconds } = {}) {
  game.rounds ||= [];
  const limit = seconds === undefined ? game.config?.songSeconds : seconds;
  const round = {
    id: id || crypto.randomUUID(),
    number: game.rounds.length + 1,
    playlistNumber,
    song: songFrom(song),
    startedAt,
    status,
    ...(limit ? { deadlineAt: startedAt + limit * 1000 } : {}),
    ...(extra ? { extra } : {})
  };
  game.rounds.push(round);
  return round;
}

// Pausa i represa del temps de la ronda (el mateix mecanisme per a Hitster i per al compte enrere informatiu).
function pauseRoundTimer(round, now = Date.now()) {
  if (round?.deadlineAt && !round.timerPausedAt) round.timerPausedAt = now;
}

function resumeRoundTimer(round, now = Date.now()) {
  if (round?.deadlineAt && round.timerPausedAt) {
    round.deadlineAt += now - round.timerPausedAt;
    round.timerPausedAt = null;
  }
}

// Forma històrica d'una cançó extreta, que veuen els clients (`drawn`). `playlistNumber` sempre hi és.
function drawnItem(round) {
  return {
    number: round.number,
    playlistNumber: round.playlistNumber ?? round.number,
    title: round.song.title,
    artist: round.song.artist,
    year: round.song.year,
    image: round.song.cover,
    spotifyUri: round.song.uri,
    durationMs: round.song.durationMs,
    at: round.startedAt,
    revealed: isRevealed(round)
  };
}

// Hitster no ha emès mai `drawn`: les seves rondes es veuen a `hitster.round`.
const drawnItems = game => (isHitster(game) ? [] : (game.rounds || []).map(drawnItem));

// Temps de la ronda per als jocs que no el porten dins `hitster.round` (compte enrere informatiu del Bingo i Descobriment).
function roundTimer(game) {
  const round = currentRound(game);
  if (!round?.deadlineAt || !game.config?.songSeconds) return null;
  return { seconds: game.config.songSeconds, deadlineAt: round.deadlineAt, pausedAt: round.timerPausedAt || null };
}

// Partides desades abans de `round.status`: el revelat vivia a `round.revealed`, a `extra.hitster.status` (Hitster)
// i a `game.revealed` (última ronda). Es porta a `round.status` i s'eliminen els camps antics. Idempotent.
function normalizeRoundStatus(game) {
  const rounds = game?.rounds || [];
  rounds.forEach((round, index) => {
    const hitster = round.extra?.hitster;
    if (!round.status) {
      if (hitster?.status) round.status = hitster.status;
      else if (round.revealed || (index === rounds.length - 1 && game.revealed)) round.status = 'revealed';
      else round.status = 'answering';
    }
    delete round.revealed;
    if (hitster) delete hitster.status;
  });
  delete game.revealed;
  return game;
}

module.exports = {
  isRevealed,
  normalizeRoundStatus,
  currentRound,
  hitsterOf,
  currentHitster,
  usedSoundtrackIds,
  startRound,
  pauseRoundTimer,
  resumeRoundTimer,
  drawnItem,
  drawnItems,
  roundTimer
};
