// Preguntes, respostes esperades i correcció de Hitster (BSO, musical i Custom). Funcions pures: sense Spotify, sense
// repositoris i sense estat; es poden provar soles.

function hitsterQuestion(color, entry) {
  if (entry && entry.difficulty === 'expert') return hitsterExpertQuestion(color);
  const year = Number(entry.releaseYear);
  if (color === 'green') return { type: 'media_type', text: 'És una sèrie o una pel·lícula?', options: ['series', 'movie'] };
  if (color === 'pink') return { type: 'before_after_2000', text: 'És d’abans o després de l’any 2000?', options: ['before', 'after'] };
  if (color === 'purple')
    return { type: 'decade', text: 'De quina dècada és?', options: Array.from({ length: 11 }, (_, index) => 1930 + index * 10) };
  if (color === 'yellow') return { type: 'title', text: 'Quin és el títol de la pel·lícula o sèrie?' };
  return { type: 'actor_character', text: 'Digues un actor o un personatge' };
}

function hitsterExpertQuestion(color) {
  if (color === 'green') return { type: 'director', text: 'Nom del director?' };
  if (color === 'pink') return { type: 'release_year', text: "Any de l'estrena?" };
  if (color === 'purple') return { type: 'actor', text: "Nom d'un actor" };
  if (color === 'yellow') return { type: 'title', text: 'Quin és el títol de la pel·lícula o sèrie?' };
  return { type: 'decade', text: 'De quina dècada és?', options: Array.from({ length: 11 }, (_, index) => 1930 + index * 10) };
}

function hitsterSong(entry) {
  return {
    title: entry.trackTitle,
    artist: entry.albumTitle || 'Banda sonora',
    year: entry.releaseYear || null,
    spotifyId: entry.spotifyId,
    uri: `spotify:track:${entry.spotifyId}`
  };
}

function hitsterMusicQuestion(color, entry, difficulty) {
  if (difficulty === 'expert') {
    if (color === 'green') return { type: 'title', text: 'Quin és el títol exacte de la cançó?' };
    if (color === 'pink') return { type: 'release_year', text: 'Quin és l’any exacte de publicació?' };
    if (color === 'yellow') return { type: 'artist', text: 'Quin és l’artista o la banda?' };
    if (color === 'purple')
      return { type: 'decade', text: 'De quina dècada és?', options: Array.from({ length: 11 }, (_, index) => 1930 + index * 10) };
    return { type: 'release_year_margin', text: 'Quin any és? (marge de ±3 anys)' };
  }
  if (color === 'green') return { type: 'artist_type', text: 'És una persona sola o un grup?', options: ['artista', 'grupo'] };
  if (color === 'pink') return { type: 'before_after_2000', text: 'És d’abans o a partir de l’any 2000?', options: ['before', 'after'] };
  if (color === 'yellow') return { type: 'release_year_margin', text: 'Quin any és? (marge de ±4 anys)' };
  if (color === 'purple')
    return { type: 'decade', text: 'De quina dècada és?', options: Array.from({ length: 11 }, (_, index) => 1930 + index * 10) };
  return { type: 'release_year_margin', text: 'Quin any és? (marge de ±2 anys)' };
}

function hitsterMusicExpected(round) {
  const entry = round.soundtrack;
  const year = Number(entry.releaseYear);
  if (round.difficulty === 'expert') {
    if (round.color === 'green') return entry.trackTitle;
    if (round.color === 'pink') return year;
    if (round.color === 'yellow') return entry.artistName;
    if (round.color === 'purple') return Math.floor(year / 10) * 10;
    return year;
  }
  if (round.color === 'green') return entry.artistType;
  if (round.color === 'pink') return year < 2000 ? 'before' : 'after';
  if (round.color === 'purple') return Math.floor(year / 10) * 10;
  return year;
}

function hitsterMusicAnswerCorrect(round, value) {
  const expected = hitsterMusicExpected(round);
  const raw = String(value ?? '');
  const type = round.question?.type;
  if (type === 'release_year_margin') {
    if (!/^\d+$/.test(raw)) return false;
    const number = Number(raw);
    const margin = round.difficulty === 'expert' ? 3 : round.color === 'yellow' ? 4 : 2;
    return Number.isInteger(number) && Math.abs(number - expected) <= margin;
  }
  if (type === 'release_year') return /^\d{4}$/.test(raw) && Number(raw) === expected;
  const number = Number(raw);
  if (type === 'decade') return number === expected;
  if (type === 'artist_type') return String(value).toLowerCase() === String(expected).toLowerCase();
  return String(value).trim().toLowerCase() === String(expected).trim().toLowerCase();
}

function hitsterExpected(round) {
  if (round.kind === 'music') return hitsterMusicExpected(round);
  const entry = round.soundtrack;
  if (round.difficulty === 'expert') {
    if (round.color === 'green') return entry.directors || [];
    if (round.color === 'pink') return Number(entry.releaseYear);
    if (round.color === 'purple') return entry.cast || [];
    if (round.color === 'yellow') return entry.title;
    return Math.floor(Number(entry.releaseYear) / 10) * 10;
  }
  if (round.color === 'green') return entry.mediaType;
  if (round.color === 'pink') return Number(entry.releaseYear) < 2000 ? 'before' : 'after';
  if (round.color === 'purple') return Math.floor(Number(entry.releaseYear) / 10) * 10;
  if (round.color === 'yellow') return entry.title;
  return Number(entry.releaseYear);
}

function hitsterAnswerCorrect(round, value) {
  if (round.kind === 'music') return hitsterMusicAnswerCorrect(round, value);
  const expected = hitsterExpected(round);
  if (round.difficulty === 'expert') {
    if (round.color === 'pink') return /^\d{4}$/.test(String(value ?? '')) && Number(value) === expected;
    if (round.color === 'blue') return /^\d+$/.test(String(value ?? '')) && Number(value) === expected;
    return null;
  }
  if (round.color === 'yellow' || round.color === 'blue') return null;
  if (round.color === 'purple') return Number(value) === expected;
  return String(value).toLowerCase() === String(expected).toLowerCase();
}

function hitsterRoundSolution(round) {
  if (round.kind === 'music')
    return {
      trackTitle: round.soundtrack.trackTitle,
      artistName: round.soundtrack.artistName,
      artistType: round.soundtrack.artistType,
      releaseYear: round.soundtrack.releaseYear,
      expected: hitsterMusicExpected(round)
    };
  return {
    mediaType: round.soundtrack.mediaType,
    title: round.soundtrack.title,
    releaseYear: round.soundtrack.releaseYear,
    directors: round.soundtrack.directors || [],
    cast: round.soundtrack.cast || [],
    expected: hitsterExpected(round)
  };
}

function hitsterStartOffset(durationMs, songSeconds, random = Math.random) {
  const duration = Number(durationMs);
  const windowMs = Math.max(0, duration - Math.max(0, Number(songSeconds) || 0) * 1000);
  return windowMs > 0 ? Math.floor(Math.min(1, Math.max(0, Number(random()) || 0)) * windowMs) : 0;
}

module.exports = {
  hitsterQuestion,
  hitsterExpertQuestion,
  hitsterSong,
  hitsterMusicQuestion,
  hitsterMusicExpected,
  hitsterMusicAnswerCorrect,
  hitsterExpected,
  hitsterAnswerCorrect,
  hitsterRoundSolution,
  hitsterStartOffset
};
