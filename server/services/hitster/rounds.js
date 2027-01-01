// Rondes de Hitster (BSO i Hits): preparar la cançó, respondre, resoldre, confirmar i tancar per temps
// o quan han respost tots. És l'únic mòdul que toca MusicBrainz, els catàlegs de Hitster i la reproducció de Spotify.
const crypto = require('crypto');
const hitsterCatalog = require('../../db/hitster-soundtracks');
const hitsterHitsCatalog = require('../../db/hitster-hits');
const musicbrainz = require('../musicbrainz-service');
const { saveGame } = require('../../db/repositories');
const { publicGame } = require('../../game');
const { currentHitster, currentRound, hitsterOf, startRound, usedSoundtrackIds } = require('../../rounds');
const { HITSTER_COLORS } = require('../../games-catalog');
const { startPlayback, pausePlayback } = require('../../lyrics/playback');
const { fail } = require('../errors');
const { gameLog } = require('../game-log');
const { assertHitster, isHitsterHits, noteFallback, requireHitsterRound } = require('../game-support');
const { hitsterAnswerCorrect, hitsterHitsQuestion, hitsterQuestion, hitsterRoundSolution, hitsterSong } = require('./questions');
const { getSpotifyTrack, pauseSpotify, playSpotifySong } = require('../spotify-service');

// Una dada del catàleg només compta com a confirmada si ho ha validat l'organitzador.
const isConfirmedTrack = track => track?.manualReview === true && track?.sourceStatus === 'confirmed';

const hitsterPrepareLocks = new Set();

const hitsterWait = ms => new Promise(resolve => setTimeout(resolve, ms));

async function loadHitsterTrackMetadata(game, spotifyId, organizerId) {
  let lastError = null;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const metadata = await getSpotifyTrack(spotifyId, organizerId);
      if (metadata?.durationMs) return metadata;
    } catch (error) {
      lastError = error;
    }
    if (attempt < 2) await hitsterWait(250);
  }
  gameLog(game).warn('hitster.metadata_unavailable', { spotifyId, ...(lastError ? { reason: lastError.message } : {}) });
  return null;
}

async function finishHitsterRound(game, current) {
  const round = hitsterOf(current);
  if (!round || current.status !== 'answering') return false;
  current.status = 'revealed';
  round.solution = hitsterRoundSolution(round);
  round.answers = (round.answers || []).map(answer => ({
    ...answer,
    automaticCorrect: answer.automaticCorrect ?? answer.correct ?? null,
    validatedCorrect: answer.validatedCorrect ?? (answer.status === 'pending' ? null : answer.correct),
    validationStatus: answer.validationStatus ?? (answer.status === 'pending' ? 'pending' : answer.correct ? 'correct' : 'incorrect')
  }));
  return true;
}

// Al deadline la cançó només es pausa (una vegada); la ronda segueix oberta fins que l'administrador la revela.
async function pauseHitsterAtDeadline(game, current) {
  const round = hitsterOf(current);
  if (round.pauseRequestedAt) return false;
  round.pauseRequestedAt = Date.now();
  try {
    noteFallback(game, await pauseSpotify(game.hostId, game.deviceId));
    round.playbackPausedAt = Date.now();
    pausePlayback(game.playback);
    game.paused = true;
    gameLog(game).info('hitster.round_deadline', { roundId: current.id, color: round.color, answers: round.answers.length });
  } catch (error) {
    round.playbackPauseError = error.message;
    gameLog(game).warn('hitster.round_deadline', {
      roundId: current.id,
      color: round.color,
      answers: round.answers.length,
      pauseFailed: true,
      reason: error.message
    });
  }
  return true;
}

async function hitsterTick(game) {
  const current = currentRound(game);
  const round = hitsterOf(current);
  if (!round || current.status !== 'answering' || game.paused || current.timerPausedAt || Date.now() < current.deadlineAt) return false;
  return pauseHitsterAtDeadline(game, current);
}

// Un sol lloc per deixar coherents els camps de l'estat d'una resposta (`null` = pendent de validar).
function setAnswerResult(answer, correct) {
  answer.validatedCorrect = correct;
  answer.validationStatus = correct === null ? 'pending' : correct ? 'correct' : 'incorrect';
  answer.status = answer.validationStatus;
  answer.correct = correct;
}

function setCorrectColor(game, playerId, color, correct) {
  game.hitster ||= {};
  game.hitster.correctColors ||= {};
  const colors = new Set(game.hitster.correctColors[playerId] || []);
  if (correct) colors.add(color);
  else colors.delete(color);
  game.hitster.correctColors[playerId] = [...colors].sort();
}

// Entrades candidates a una ronda: les cançons de la playlist (Hits) o el catàleg de bandes sonores (BSO).
async function candidateEntries(game) {
  if (!isHitsterHits(game)) return hitsterCatalog.list({ active: true });
  return (game.playlist.songs || []).map(song => ({
    id: song.spotifyId || song.uri || song.number,
    spotifyId: song.spotifyId,
    trackTitle: song.title,
    artistName: song.artist,
    artistType: null,
    releaseYear: song.year || null,
    isrc: song.isrc || null,
    sourceSong: song
  }));
}

function skipTrack(game, id) {
  game.hitster.skippedTrackIds ||= [];
  game.hitster.skippedTrackIds.push(id);
}

const withEntry = (song, entry) => ({ ...song, title: entry.trackTitle, artist: entry.artistName, year: entry.releaseYear });

const isArtist = type => ['artista', 'grupo'].includes(type);

// Dades verificades d'una cançó Hits: del catàleg confirmat o de MusicBrainz. Retorna `null` si s'ha de descartar.
async function resolveHitsCandidate(game, organizer, candidate, color, roundId) {
  const confirmed = await hitsterHitsCatalog.findTrackBySpotifyId(candidate.spotifyId);
  const song = {
    ...(candidate.sourceSong || {}),
    title: confirmed?.trackTitle || candidate.trackTitle,
    artist: confirmed?.artistName || candidate.artistName,
    year: confirmed?.releaseYear || candidate.releaseYear,
    spotifyId: candidate.spotifyId,
    uri: candidate.sourceSong?.uri || `spotify:track:${candidate.spotifyId}`
  };
  const resolved = confirmed
    ? {
        status: 'matched',
        trackTitle: confirmed.trackTitle,
        artistName: confirmed.artistName,
        artistType: confirmed.artistType,
        releaseYear: confirmed.releaseYear,
        musicbrainzId: confirmed.musicbrainzId,
        confidence: confirmed.confidence,
        sourceStatus: isConfirmedTrack(confirmed) ? 'confirmed' : 'catalog'
      }
    : await musicbrainz.resolve(song, { contact: organizer.email || game.musicbrainzContact, gameId: game.id, roundId });
  if (resolved.status === 'temporary_error') {
    // MusicBrainz pot estar temporalment limitat (503/429). No descartem la
    // cançó: Spotify ja ens dona les dades mínimes per reproduir-la i la
    // revisió manual permet corregir el tipus d’artista i l’any.
    const entry = {
      id: candidate.id,
      spotifyId: candidate.spotifyId,
      trackTitle: candidate.trackTitle,
      artistName: candidate.artistName,
      artistType: isArtist(candidate.sourceSong?.artistType) ? candidate.sourceSong.artistType : 'artista',
      releaseYear: candidate.releaseYear,
      musicbrainzId: null,
      confidence: null,
      sourceStatus: 'spotify-fallback'
    };
    return { entry, song: withEntry(song, entry), confirmed: null };
  }
  if (resolved.status !== 'matched') return null;
  if (color === 'green' && game.config.difficulty !== 'expert' && !isArtist(resolved.artistType)) return null;
  const entry = {
    id: candidate.id,
    spotifyId: candidate.spotifyId,
    trackTitle: resolved.trackTitle,
    artistName: resolved.artistName,
    artistType: resolved.artistType,
    releaseYear: resolved.releaseYear,
    musicbrainzId: resolved.musicbrainzId,
    confidence: resolved.confidence
  };
  return { entry, song: withEntry(song, entry), confirmed };
}

// Tria la cançó de la ronda entre uns quants candidats a l'atzar, descartant els que no es poden verificar.
async function pickHitsterEntry(game, organizer, roundId) {
  const entries = await candidateEntries(game);
  const used = new Set(usedSoundtrackIds(game));
  const skipped = new Set(game.hitster?.skippedTrackIds || []);
  const remaining = entries.filter(entry => !used.has(entry.id) && !skipped.has(entry.id));
  if (!remaining.length) fail(400, 'No queden entrades Hitster disponibles');
  const shuffled = remaining
    .slice()
    .sort(() => Math.random() - 0.5)
    .slice(0, Math.min(10, remaining.length));
  for (const candidate of shuffled) {
    const color = HITSTER_COLORS[Math.floor(Math.random() * HITSTER_COLORS.length)];
    if (!isHitsterHits(game)) return { entry: candidate, song: hitsterSong(candidate), confirmed: null, color };
    const picked = await resolveHitsCandidate(game, organizer, candidate, color, roundId);
    if (picked) return { ...picked, color };
    skipTrack(game, candidate.id);
  }
  fail(503, 'No s’ha trobat cap cançó prou fiable per preparar la ronda', { code: 'hitster_hits_prepare_failed' });
}

// Dades pròpies de Hitster d'aquesta ronda; el que és comú (cançó, temps, portada) viu a la ronda.
function buildHitsterExtra(game, { entry, color, confirmed }) {
  const hits = isHitsterHits(game);
  const difficulty = game.config.difficulty === 'expert' ? 'expert' : 'basic';
  const extra = {
    // `kind` és la forma de la pregunta (cançó, artista, any) i està desat a les rondes: no porta el nom del joc.
    kind: hits ? 'music' : 'bso',
    soundtrack: entry,
    difficulty,
    color,
    question: hits ? hitsterHitsQuestion(color, entry, difficulty) : hitsterQuestion(color, { ...entry, difficulty }),
    answers: [],
    requiredPlayerIds: game.players.map(player => player.id)
  };
  if (hits) {
    const isConfirmed = isConfirmedTrack(confirmed);
    extra.review = {
      spotifyId: entry.spotifyId,
      trackTitle: entry.trackTitle,
      artistName: entry.artistName,
      artistType: entry.artistType,
      releaseYear: entry.releaseYear,
      musicbrainzId: entry.musicbrainzId || null,
      confidence: entry.confidence || null,
      confirmed: isConfirmed,
      confirmedAt: isConfirmed ? confirmed.updatedAt : null,
      sourceStatus: isConfirmed ? 'confirmed' : entry.sourceStatus || 'matched'
    };
  }
  return extra;
}

async function prepareHitsterRound(game, organizer) {
  assertHitster(game);
  if (game.status !== 'playing') fail(409, 'La partida encara no està iniciada');
  if (currentRound(game)?.status === 'answering' && currentHitster(game)) fail(409, 'Ja hi ha una pregunta activa');
  const prepareRoundId = crypto.randomUUID();
  const { entry, song, color, confirmed } = await pickHitsterEntry(game, organizer, prepareRoundId);
  const startedAt = Date.now();
  let playableSong = song;
  if (song.spotifyId) {
    const metadata = await loadHitsterTrackMetadata(game, song.spotifyId, organizer.id);
    if (metadata)
      playableSong = {
        ...song,
        uri: metadata.uri || song.uri,
        durationMs: metadata.durationMs,
        image: metadata.image || null,
        lyricsArtist: metadata.artist || null
      };
  }
  game.hitster ||= {};
  const extra = buildHitsterExtra(game, { entry, color, confirmed });
  const roundSong = {
    spotifyId: playableSong.spotifyId || song.spotifyId,
    uri: playableSong.uri,
    title: playableSong.title,
    artist: playableSong.artist,
    year: playableSong.year || null,
    cover: playableSong.image || song.image || null,
    durationMs: playableSong.durationMs || null,
    // Artista real de Spotify per buscar la lletra: a BSO `artist` és el títol de l'àlbum de la banda sonora.
    ...(playableSong.lyricsArtist ? { lyricsArtist: playableSong.lyricsArtist } : {})
  };
  try {
    const playback = await playSpotifySong(game, playableSong, organizer.id);
    noteFallback(game, playback);
    game.playback = startPlayback(null, startedAt); // cada cançó comença amb la sincronització a zero
    game.paused = false;
    roundSong.uri = playback.uri || roundSong.uri;
    roundSong.durationMs = playback.durationMs || roundSong.durationMs;
    roundSong.cover ||= playback.image || null;
  } catch (error) {
    extra.playbackError = error.message;
    gameLog(game).warn('song.play_failed', { roundId: prepareRoundId, title: playableSong.title, reason: error.message, code: error.code });
  }
  startRound(game, { id: prepareRoundId, song: roundSong, startedAt, seconds: game.config.songSeconds, extra: { hitster: extra } });
  await saveGame(game);
  return publicGame(game);
}

async function startHitsterRound(game, organizer) {
  if (hitsterPrepareLocks.has(game.id)) fail(409, 'La cançó encara s’està preparant', { code: 'hitster_prepare_in_progress' });
  hitsterPrepareLocks.add(game.id);
  game.hitster ||= { skippedTrackIds: [] };
  const preparingSince = Date.now();
  game.hitster.prepare = { status: 'preparing', startedAt: preparingSince };
  await saveGame(game);
  try {
    await prepareHitsterRound(game, organizer);
    game.hitster.prepare = { status: 'ready', completedAt: Date.now() };
    await saveGame(game);
    const current = currentRound(game);
    const round = hitsterOf(current);
    gameLog(game).info('hitster.round_prepared', {
      roundId: current?.id,
      color: round?.color,
      questionType: round?.question?.type,
      durationMs: game.hitster.prepare.completedAt - preparingSince
    });
    return publicGame(game);
  } catch (error) {
    game.hitster.prepare = { status: 'failed', completedAt: Date.now(), message: error.message };
    await saveGame(game);
    gameLog(game).warn('hitster.round_failed', { reason: error.message, ...(error.extra?.code ? { code: error.extra.code } : {}) });
    throw error;
  } finally {
    hitsterPrepareLocks.delete(game.id);
  }
}

async function answerHitster(game, data) {
  assertHitster(game);
  const { current, round } = requireHitsterRound(game);
  if (await hitsterTick(game)) await saveGame(game);
  if (current.status !== 'answering') fail(409, 'El temps de resposta ja s’ha acabat');
  const player = game.players.find(item => item.id === data.playerId);
  if (!player) fail(404, 'Jugador no trobat');
  if (round.answers.some(answer => answer.playerId === player.id)) fail(409, 'Ja has respost aquesta pregunta');
  const value = data.value;
  if (value === undefined || value === null || String(value).trim() === '') fail(400, 'La resposta no pot estar buida');
  if (round.question?.type === 'release_year' && !/^\d{4}$/.test(String(value).trim())) fail(400, 'L’any ha de tenir exactament 4 xifres');
  if (round.question?.type === 'decade' && !(round.question.options || []).map(Number).includes(Number(value)))
    fail(400, 'Selecciona una dècada vàlida');
  const automaticCorrect = hitsterAnswerCorrect(round, value);
  const answer = { playerId: player.id, playerName: player.name, value, submittedAt: Date.now(), automaticCorrect };
  setAnswerResult(answer, automaticCorrect);
  round.answers.push(answer);
  if (automaticCorrect !== null) setCorrectColor(game, player.id, round.color, automaticCorrect);
  await saveGame(game);
  gameLog(game).info('hitster.answer', {
    roundId: current.id,
    color: round.color,
    questionType: round.question?.type,
    playerId: player.id,
    playerName: player.name,
    automaticCorrect
  });
  return { ok: true, answer: round.answers.at(-1), game: publicGame(game, 'player', { playerId: player.id }) };
}

async function resolveHitsterAnswer(game, data) {
  assertHitster(game);
  const current = currentRound(game);
  const round = hitsterOf(current);
  const answer = round?.answers?.find(item => item.playerId === data.playerId);
  if (!answer) fail(404, 'Resposta no trobada');
  if (current.status === 'answering') fail(409, 'Cal revelar la cançó abans de validar les respostes');
  setAnswerResult(answer, Boolean(data.correct));
  setCorrectColor(game, answer.playerId, round.color, answer.validatedCorrect);
  await saveGame(game);
  gameLog(game).info('hitster.answer_validated', {
    roundId: current.id,
    color: round.color,
    playerId: answer.playerId,
    playerName: answer.playerName,
    correct: answer.validatedCorrect
  });
  return publicGame(game);
}

async function confirmHitsterRound(game) {
  assertHitster(game);
  const { current, round } = requireHitsterRound(game);
  if (current.status === 'answering') fail(409, 'Cal revelar la cançó abans de confirmar la ronda');
  if (
    (round.answers || []).some(
      answer =>
        (answer.validationStatus ?? answer.status) === 'pending' ||
        answer.validatedCorrect === null ||
        answer.validatedCorrect === undefined
    )
  )
    fail(409, 'Encara hi ha respostes pendents de validar');
  round.validationConfirmedAt ||= Date.now();
  current.status = 'confirmed';
  await saveGame(game);
  gameLog(game).info('hitster.round_confirmed', { roundId: current.id, color: round.color, answers: round.answers.length });
  return publicGame(game);
}

async function revealHitsterRound(game) {
  assertHitster(game);
  const { current, round } = requireHitsterRound(game);
  if (await finishHitsterRound(game, current)) {
    await saveGame(game);
    gameLog(game).info('hitster.round_revealed', { roundId: current.id, color: round.color, answers: round.answers.length });
  }
  return publicGame(game);
}

module.exports = { hitsterTick, startHitsterRound, answerHitster, resolveHitsterAnswer, confirmHitsterRound, revealHitsterRound };
