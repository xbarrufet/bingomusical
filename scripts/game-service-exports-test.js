// Fixa la superfície pública de server/services/game-service.js (la façana que fan servir les rutes i els tests).
// Si es mou lògica a altres mòduls, aquesta llista no ha de canviar.
const assert = require('assert');
const service = require('../server/services/game-service');

const expected = [
  'GameError',
  'answerHitster',
  'buzzCarrera',
  'cardPattern',
  'changePlaylist',
  'closeGame',
  'confirmHitsterHitsData',
  'confirmHitsterRound',
  'revealHitsterRound',
  'createCard',
  'createGame',
  'createHitsterCard',
  'drawSong',
  'editHitsterHitsData',
  'finalResultsFor',
  'getGameView',
  'getLyrics',
  'getSongs',
  'heartbeat',
  'hitsterHitsAnswerCorrect',
  'hitsterHitsExpected',
  'hitsterHitsQuestion',
  'joinGame',
  'localIp',
  'markCell',
  'newGameId',
  'nextCarreraSong',
  'pauseGame',
  'prefetchLyricsFor',
  'publicGame',
  'resolveCarreraAnswer',
  'resolveHitsterAnswer',
  'resumeGame',
  'revealSong',
  'setDevice',
  'setHitsterCorrectColor',
  'setLyricsOffset',
  'startGame',
  'startHitsterRound',
  'syncDrawnMarks',
  'touchParticipant'
];

assert.deepStrictEqual(Object.keys(service).sort(), expected.slice().sort(), 'exports de game-service.js');
for (const name of expected)
  assert.ok(
    name === 'GameError' ? typeof service[name] === 'function' : typeof service[name] === 'function',
    `${name} ha de ser una funció`
  );
assert.ok(new service.GameError(400, 'x') instanceof Error);
console.log(`Game service exports OK · ${expected.length} exports`);
