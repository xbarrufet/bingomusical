// Rellotge de reproducció de la cançó actual, per sincronitzar la lletra a la TV.
const MAX_OFFSET_MS = 10000;
const DRIFT_THRESHOLD_MS = 400;

function startPlayback(previous, now = Date.now()) {
  return { startedAt: now, pausedAt: null, pausedMs: 0, offsetMs: previous?.offsetMs || 0 };
}

function pausePlayback(playback, now = Date.now()) {
  if (playback && !playback.pausedAt) playback.pausedAt = now;
  return playback;
}

function resumePlayback(playback, now = Date.now()) {
  if (playback?.pausedAt) {
    playback.pausedMs = (playback.pausedMs || 0) + (now - playback.pausedAt);
    playback.pausedAt = null;
  }
  return playback;
}

function elapsedMs(playback, now = Date.now()) {
  if (!playback) return 0;
  return Math.max(0, (playback.pausedAt ?? now) - playback.startedAt - (playback.pausedMs || 0) + (playback.offsetMs || 0));
}

function setOffset(playback, offsetMs) {
  const value = Math.max(-MAX_OFFSET_MS, Math.min(MAX_OFFSET_MS, Math.round(Number(offsetMs) || 0)));
  playback.offsetMs = value;
  return value;
}

// Reajusta l'inici amb la posició real de Spotify; retorna true si ha canviat.
function applyProgress(playback, progressMs, now = Date.now()) {
  if (!playback || playback.pausedAt || !Number.isFinite(progressMs)) return false;
  const startedAt = now - progressMs - (playback.pausedMs || 0);
  if (Math.abs(startedAt - playback.startedAt) <= DRIFT_THRESHOLD_MS) return false;
  playback.startedAt = startedAt;
  return true;
}

function publicPlayback(game, now = Date.now()) {
  if (!game.playback || game.status !== 'playing' || !game.rounds?.length) return null;
  return {
    elapsedMs: elapsedMs(game.playback, now),
    running: !game.playback.pausedAt && !game.paused,
    offsetMs: game.playback.offsetMs || 0
  };
}

module.exports = { MAX_OFFSET_MS, startPlayback, pausePlayback, resumePlayback, elapsedMs, setOffset, applyProgress, publicPlayback };
