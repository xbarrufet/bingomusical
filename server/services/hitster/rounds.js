// Rondes de Hitster (BSO, musical i Custom): preparar la cançó, respondre, resoldre, confirmar i tancar per temps
// o quan han respost tots. És l'únic mòdul que toca MusicBrainz, els catàlegs de Hitster i la reproducció de Spotify.
const crypto = require('crypto');
const hitsterMusicCatalog = require('../../db/hitster-music');
const hitsterCatalog = require('../../db/hitster-soundtracks');
const hitsterCustomCatalog = require('../../db/hitster-music');
const musicbrainz = require('../musicbrainz-service');
const { saveGame } = require('../../db/repositories');
const { publicGame } = require('../../game');
const { HITSTER_COLORS } = require('../../games-catalog');
const { startPlayback } = require('../../lyrics/playback');
const { fail } = require('../errors');
const { isHitster, isHitsterCustom, isHitsterMusic, noteFallback } = require('../game-support');
const {
  hitsterAnswerCorrect,
  hitsterMusicQuestion,
  hitsterQuestion,
  hitsterRoundSolution,
  hitsterSong,
  hitsterStartOffset
} = require('./questions');
const { getSpotifyTrack, pauseSpotify, playSpotifySong } = require('../spotify-service');

const hitsterPrepareLocks = new Set();

const hitsterWait = ms => new Promise(resolve => setTimeout(resolve, ms));

async function loadHitsterTrackMetadata(spotifyId, organizerId) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const metadata = await getSpotifyTrack(spotifyId, organizerId);
      if (metadata?.durationMs) return metadata;
    } catch (error) {}
    if (attempt < 2) await hitsterWait(250);
  }
  return null;
}

async function finishHitsterRound(game, round) {
  if (!round || round.status !== 'answering') return false;
  round.status = 'revealed';
  round.solution = hitsterRoundSolution(round);
  round.answers = (round.answers || []).map(answer => ({
    ...answer,
    automaticCorrect: answer.automaticCorrect ?? answer.correct ?? null,
    validatedCorrect: answer.validatedCorrect ?? (answer.status === 'pending' ? null : answer.correct),
    validationStatus: answer.validationStatus ?? (answer.status === 'pending' ? 'pending' : answer.correct ? 'correct' : 'incorrect')
  }));
  if (!round.pauseRequestedAt) {
    round.pauseRequestedAt = Date.now();
    try {
      const result = await pauseSpotify(game.hostId, game.deviceId);
      noteFallback(game, result);
      round.playbackPausedAt = Date.now();
    } catch (error) {
      round.playbackPauseError = error.message;
    }
  }
  return true;
}

async function hitsterTick(game) {
  const round = game.hitster?.currentRound;
  if (!round || round.status !== 'answering' || game.paused || round.timerPausedAt || Date.now() < round.deadlineAt) return false;
  return finishHitsterRound(game, round);
}

function hitsterAllPlayersAnswered(round) {
  const required = Array.isArray(round?.requiredPlayerIds) ? round.requiredPlayerIds : [];
  if (!required.length) return false;
  const answered = new Set((round.answers || []).map(answer => answer.playerId));
  return required.every(playerId => answered.has(playerId));
}

function setCorrectColor(game, playerId, color, correct) {
  game.hitster ||= { usedSoundtrackIds: [], currentRound: null };
  game.hitster.correctColors ||= {};
  const colors = new Set(game.hitster.correctColors[playerId] || []);
  if (correct) colors.add(color);
  else colors.delete(color);
  game.hitster.correctColors[playerId] = [...colors].sort();
}

async function prepareHitsterRound(game, organizer) {
  if (!isHitster(game)) fail(400, 'Aquesta acció només està disponible a Hitster BSO');
  if (game.status !== 'playing') fail(409, 'La partida encara no està iniciada');
  const previous = game.hitster?.currentRound;
  if (previous?.status === 'answering') fail(409, 'Ja hi ha una pregunta activa');
  const entries = isHitsterMusic(game)
    ? await hitsterMusicCatalog.activeTracks(game.config.blockId)
    : isHitsterCustom(game)
      ? (game.playlist.songs || []).map(song => ({
          id: song.spotifyId || song.uri || song.number,
          spotifyId: song.spotifyId,
          trackTitle: song.title,
          artistName: song.artist,
          artistType: null,
          releaseYear: song.year || null,
          isrc: song.isrc || null,
          sourceSong: song
        }))
      : await hitsterCatalog.list({ active: true });
  const used = new Set(game.hitster?.usedSoundtrackIds || []);
  const skipped = new Set(game.hitster?.skippedTrackIds || []);
  const remaining = entries.filter(entry => !used.has(entry.id) && !skipped.has(entry.id));
  if (!remaining.length) fail(400, 'No queden entrades Hitster disponibles');
  const shuffled = remaining
    .slice()
    .sort(() => Math.random() - 0.5)
    .slice(0, Math.min(10, remaining.length));
  const prepareRoundId = crypto.randomUUID();
  let entry;
  let song;
  let color;
  let selectedConfirmedCustom = null;
  for (const candidate of shuffled) {
    color = HITSTER_COLORS[Math.floor(Math.random() * HITSTER_COLORS.length)];
    const confirmedCustom = isHitsterCustom(game)
      ? (await hitsterCustomCatalog.findTrackBySpotifyId(candidate.spotifyId, { confirmedOnly: true })) ||
        (await hitsterCustomCatalog.findTrackBySpotifyId(candidate.spotifyId, { allBlocks: true, excludeBlockName: 'Custom' }))
      : null;
    song = isHitsterMusic(game)
      ? {
          title: candidate.trackTitle,
          artist: candidate.artistName,
          year: candidate.releaseYear,
          spotifyId: candidate.spotifyId,
          uri: `spotify:track:${candidate.spotifyId}`
        }
      : isHitsterCustom(game)
        ? {
            ...(candidate.sourceSong || {}),
            title: confirmedCustom?.trackTitle || candidate.trackTitle,
            artist: confirmedCustom?.artistName || candidate.artistName,
            year: confirmedCustom?.releaseYear || candidate.releaseYear,
            spotifyId: candidate.spotifyId,
            uri: candidate.sourceSong?.uri || `spotify:track:${candidate.spotifyId}`
          }
        : hitsterSong(candidate);
    if (isHitsterCustom(game)) {
      const resolved = confirmedCustom
        ? {
            status: 'matched',
            trackTitle: confirmedCustom.trackTitle,
            artistName: confirmedCustom.artistName,
            artistType: confirmedCustom.artistType,
            releaseYear: confirmedCustom.releaseYear,
            musicbrainzId: confirmedCustom.musicbrainzId,
            confidence: confirmedCustom.confidence,
            sourceStatus: 'confirmed'
          }
        : await musicbrainz.resolve(song, {
            contact: organizer.email || game.musicbrainzContact,
            gameId: game.id,
            roundId: prepareRoundId
          });
      if (resolved.status === 'temporary_error') {
        // MusicBrainz pot estar temporalment limitat (503/429). No descartem la
        // cançó: Spotify ja ens dona les dades mínimes per reproduir-la i la
        // revisió manual permet corregir el tipus d’artista i l’any.
        const fallbackArtistType = ['artista', 'grupo'].includes(candidate.sourceSong?.artistType)
          ? candidate.sourceSong.artistType
          : 'artista';
        entry = {
          id: candidate.id,
          spotifyId: candidate.spotifyId,
          trackTitle: candidate.trackTitle,
          artistName: candidate.artistName,
          artistType: fallbackArtistType,
          releaseYear: candidate.releaseYear,
          musicbrainzId: null,
          confidence: null,
          sourceStatus: 'spotify-fallback'
        };
        selectedConfirmedCustom = null;
        song = { ...song, title: entry.trackTitle, artist: entry.artistName, year: entry.releaseYear };
        break;
      }
      if (resolved.status !== 'matched') {
        game.hitster.skippedTrackIds ||= [];
        game.hitster.skippedTrackIds.push(candidate.id);
        continue;
      }
      if (color === 'green' && game.config.difficulty !== 'expert' && !['artista', 'grupo'].includes(resolved.artistType)) {
        game.hitster.skippedTrackIds ||= [];
        game.hitster.skippedTrackIds.push(candidate.id);
        continue;
      }
      entry = {
        id: candidate.id,
        spotifyId: candidate.spotifyId,
        trackTitle: resolved.trackTitle,
        artistName: resolved.artistName,
        artistType: resolved.artistType,
        releaseYear: resolved.releaseYear,
        musicbrainzId: resolved.musicbrainzId,
        confidence: resolved.confidence
      };
      selectedConfirmedCustom = confirmedCustom;
      song = { ...song, title: entry.trackTitle, artist: entry.artistName, year: entry.releaseYear };
      break;
    }
    entry = candidate;
    break;
  }
  if (!entry) fail(503, 'No s’ha trobat cap cançó prou fiable per preparar la ronda', { code: 'hitster_custom_prepare_failed' });
  const startedAt = Date.now();
  let playableSong = song;
  if (song.spotifyId) {
    const metadata = await loadHitsterTrackMetadata(song.spotifyId, organizer.id);
    if (metadata) playableSong = { ...song, uri: metadata.uri || song.uri, durationMs: metadata.durationMs, image: metadata.image || null };
  }
  const startOffsetMs = hitsterStartOffset(playableSong.durationMs, game.config.songSeconds);
  game.hitster ||= { usedSoundtrackIds: [], currentRound: null };
  const difficulty = game.config.difficulty === 'expert' ? 'expert' : 'basic';
  const round = {
    id: prepareRoundId,
    kind: isHitsterMusic(game) || isHitsterCustom(game) ? 'music' : 'bso',
    soundtrack: entry,
    difficulty,
    color,
    question:
      isHitsterMusic(game) || isHitsterCustom(game)
        ? hitsterMusicQuestion(color, entry, difficulty)
        : hitsterQuestion(color, { ...entry, difficulty }),
    startedAt,
    deadlineAt: startedAt + game.config.songSeconds * 1000,
    status: 'answering',
    image: playableSong.image || song.image || null,
    answers: [],
    requiredPlayerIds: game.players.map(player => player.id),
    startOffsetMs
  };
  if (isHitsterCustom(game)) {
    game.hitster.review = {
      roundId: round.id,
      spotifyId: entry.spotifyId,
      trackTitle: entry.trackTitle,
      artistName: entry.artistName,
      artistType: entry.artistType,
      releaseYear: entry.releaseYear,
      musicbrainzId: entry.musicbrainzId || null,
      confidence: entry.confidence || null,
      confirmed: Boolean(selectedConfirmedCustom),
      confirmedAt: selectedConfirmedCustom?.updatedAt || null,
      sourceStatus: selectedConfirmedCustom ? 'confirmed' : entry.sourceStatus || 'matched'
    };
  }
  try {
    const playback = await playSpotifySong(game, playableSong, organizer.id, { positionMs: startOffsetMs });
    noteFallback(game, playback);
    game.playback = startPlayback(null, startedAt); // cada cançó comença amb la sincronització a zero
    game.paused = false;
    round.playback = { uri: playback.uri, image: playback.image, durationMs: playback.durationMs };
    round.image ||= playback.image || null;
  } catch (error) {
    round.playbackError = error.message;
  }
  game.hitster.usedSoundtrackIds.push(entry.id);
  game.hitster.currentRound = round;
  await saveGame(game);
  return publicGame(game);
}

async function startHitsterRound(game, organizer) {
  if (hitsterPrepareLocks.has(game.id)) fail(409, 'La cançó encara s’està preparant', { code: 'hitster_prepare_in_progress' });
  hitsterPrepareLocks.add(game.id);
  game.hitster ||= { usedSoundtrackIds: [], skippedTrackIds: [], currentRound: null };
  game.hitster.prepare = { status: 'preparing', startedAt: Date.now() };
  await saveGame(game);
  try {
    const result = await prepareHitsterRound(game, organizer);
    game.hitster.prepare = { status: 'ready', completedAt: Date.now() };
    await saveGame(game);
    return publicGame(game);
  } catch (error) {
    game.hitster.prepare = { status: 'failed', completedAt: Date.now(), message: error.message };
    await saveGame(game);
    throw error;
  } finally {
    hitsterPrepareLocks.delete(game.id);
  }
}

async function answerHitster(game, data) {
  if (!isHitster(game)) fail(400, 'Aquesta acció només està disponible a Hitster');
  const round = game.hitster?.currentRound;
  if (!round) fail(409, 'No hi ha cap pregunta activa');
  if (await hitsterTick(game)) await saveGame(game);
  if (round.status !== 'answering') fail(409, 'El temps de resposta ja s’ha acabat');
  const player = game.players.find(item => item.id === data.playerId);
  if (!player) fail(404, 'Jugador no trobat');
  if (round.answers.some(answer => answer.playerId === player.id)) fail(409, 'Ja has respost aquesta pregunta');
  const value = data.value;
  if (value === undefined || value === null || String(value).trim() === '') fail(400, 'La resposta no pot estar buida');
  if (round.question?.type === 'release_year' && !/^\d{4}$/.test(String(value).trim())) fail(400, 'L’any ha de tenir exactament 4 xifres');
  if (round.question?.type === 'decade' && !(round.question.options || []).map(Number).includes(Number(value)))
    fail(400, 'Selecciona una dècada vàlida');
  const automaticCorrect = hitsterAnswerCorrect(round, value);
  const validationStatus = automaticCorrect === null ? 'pending' : automaticCorrect ? 'correct' : 'incorrect';
  round.answers.push({
    playerId: player.id,
    playerName: player.name,
    value,
    submittedAt: Date.now(),
    automaticCorrect,
    validatedCorrect: automaticCorrect,
    validationStatus,
    status: validationStatus,
    correct: automaticCorrect
  });
  if (automaticCorrect !== null) setCorrectColor(game, player.id, round.color, automaticCorrect);
  if (hitsterAllPlayersAnswered(round)) await finishHitsterRound(game, round);
  await saveGame(game);
  return { ok: true, answer: round.answers.at(-1), game: publicGame(game, 'player', { playerId: player.id }) };
}

async function resolveHitsterAnswer(game, data) {
  if (!isHitster(game)) fail(400, 'Aquesta acció només està disponible a Hitster BSO');
  const round = game.hitster?.currentRound;
  const answer = round?.answers?.find(item => item.playerId === data.playerId);
  if (!answer) fail(404, 'Resposta no trobada');
  if (round.status === 'answering') await hitsterTick(game);
  if (round.status === 'answering') fail(409, 'El temps de resposta encara no s’ha acabat');
  answer.validatedCorrect = Boolean(data.correct);
  answer.validationStatus = answer.validatedCorrect ? 'correct' : 'incorrect';
  answer.status = answer.validationStatus;
  answer.correct = answer.validatedCorrect;
  setCorrectColor(game, answer.playerId, round.color, answer.validatedCorrect);
  await saveGame(game);
  return publicGame(game);
}

async function confirmHitsterRound(game) {
  if (!isHitster(game)) fail(400, 'Aquesta acció només està disponible a Hitster BSO');
  const round = game.hitster?.currentRound;
  if (!round) fail(409, 'No hi ha cap pregunta activa');
  if (round.status === 'answering') await hitsterTick(game);
  if (round.status === 'answering') fail(409, 'El temps de resposta encara no s’ha acabat');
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
  round.status = 'confirmed';
  await saveGame(game);
  return publicGame(game);
}

module.exports = { hitsterTick, startHitsterRound, answerHitster, resolveHitsterAnswer, confirmHitsterRound };
