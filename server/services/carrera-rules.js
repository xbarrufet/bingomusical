function initialCarreraState() {
  return {
    round: 0,
    status: 'waiting',
    playlistNumber: null,
    elapsedMs: 0,
    playStartedAt: null,
    currentPlayerId: null,
    queue: [],
    excludedPlayerIds: [],
    answeredPlayerIds: [],
    playerNames: {},
    scores: {},
    version: 0
  };
}

function activeElapsedMs(state, now = Date.now()) {
  return (
    Math.max(0, Number(state.elapsedMs) || 0) +
    (state.status === 'playing' && state.playStartedAt ? Math.max(0, now - state.playStartedAt) : 0)
  );
}

function startCarreraRound(previous, song, now = Date.now()) {
  return {
    ...initialCarreraState(),
    round: (Number(previous?.round) || 0) + 1,
    status: 'playing',
    playlistNumber: song.number,
    songId: song.id || song.spotifyId || null,
    songTitle: song.title,
    songArtist: song.artist,
    songCover: song.cover || song.image || null,
    playStartedAt: now,
    changedAt: now,
    scores: { ...(previous?.scores || {}) },
    playerNames: { ...(previous?.playerNames || {}) }
  };
}

function enqueueBuzz(state, player, now = Date.now()) {
  if (!['playing', 'answering'].includes(state.status)) return { state, accepted: false, reason: 'round_closed' };
  if (state.excludedPlayerIds.includes(player.id)) return { state, accepted: false, reason: 'excluded' };
  if (state.queue.some(item => item.playerId === player.id) || state.answeredPlayerIds.includes(player.id))
    return { state, accepted: false, reason: 'already_pressed' };
  const elapsedMs = activeElapsedMs(state, now);
  const item = { playerId: player.id, playerName: player.name, elapsedMs, queuedAt: now };
  const playerNames = { ...(state.playerNames || {}), [player.id]: player.name };
  if (state.status === 'playing') {
    return {
      accepted: true,
      pause: true,
      state: { ...state, playerNames, status: 'answering', elapsedMs, playStartedAt: null, currentPlayerId: player.id, queue: [item] }
    };
  }
  return { accepted: true, pause: false, state: { ...state, playerNames, queue: [...state.queue, item] } };
}

function pointsForWrongAnswers(wrongAnswers) {
  return Math.max(1, 10 - 3 * Math.max(0, Number(wrongAnswers) || 0));
}

function adjudicate(state, correct, now = Date.now()) {
  if (state.status !== 'answering' || !state.currentPlayerId || !state.queue.length)
    return { accepted: false, reason: 'no_answer_pending', state };
  const [current, ...pending] = state.queue;
  const answeredPlayerIds = [...state.answeredPlayerIds, current.playerId];
  if (correct) {
    const points = pointsForWrongAnswers(state.excludedPlayerIds.length);
    return {
      accepted: true,
      resume: false,
      points,
      state: {
        ...state,
        status: 'won',
        currentPlayerId: null,
        queue: [],
        answeredPlayerIds,
        scores: { ...state.scores, [current.playerId]: (state.scores[current.playerId] || 0) + points },
        completedAt: now
      }
    };
  }
  const excludedPlayerIds = [...state.excludedPlayerIds, current.playerId];
  if (pending.length) {
    return {
      accepted: true,
      resume: false,
      state: { ...state, status: 'answering', currentPlayerId: pending[0].playerId, queue: pending, answeredPlayerIds, excludedPlayerIds }
    };
  }
  return {
    accepted: true,
    resume: true,
    state: { ...state, status: 'playing', currentPlayerId: null, queue: [], answeredPlayerIds, excludedPlayerIds, playStartedAt: now }
  };
}

module.exports = { initialCarreraState, activeElapsedMs, startCarreraRound, enqueueBuzz, adjudicate, pointsForWrongAnswers };
