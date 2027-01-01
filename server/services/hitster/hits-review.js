const catalog = require('../../db/hitster-hits');
const { normalizeReview } = require('../hitster-hits-service');
const { saveGame } = require('../../db/repositories');
const { publicGame } = require('../../game');
const { fail } = require('../errors');
const { gameLog } = require('../game-log');
const { currentHitster } = require('../../rounds');

function currentReview(game) {
  const round = currentHitster(game);
  if (!round || game.gameType !== 'hitster-hits') fail(409, 'No hi ha cap cançó Hits activa');
  // La revisió viu dins la ronda a la qual pertany: no pot correspondre a una altra cançó.
  if (!round.review) fail(409, 'Les dades de revisió ja no corresponen a la cançó actual');
  return round.review;
}

function applyReview(game, values) {
  const review = currentReview(game);
  const round = currentHitster(game);
  Object.assign(review, {
    trackTitle: values.track_title,
    artistName: values.artist_name,
    artistType: values.artist_type,
    releaseYear: values.release_year
  });
  round.soundtrack.trackTitle = values.track_title;
  round.soundtrack.artistName = values.artist_name;
  round.soundtrack.artistType = values.artist_type;
  round.soundtrack.releaseYear = values.release_year;
  return review;
}

async function editHitsterHitsData(game, data) {
  if (game.gameType !== 'hitster-hits') fail(400, 'Aquesta acció només està disponible a Hitster Hits');
  const normalized = normalizeReview({ ...data, spotifyId: data.spotifyId || currentHitster(game)?.review?.spotifyId });
  applyReview(game, normalized);
  await saveGame(game);
  gameLog(game).info('hitster.data_edited', { spotifyId: normalized.spotifyId });
  return publicGame(game);
}

async function confirmHitsterHitsData(game, data = {}) {
  if (game.gameType !== 'hitster-hits') fail(400, 'Aquesta acció només està disponible a Hitster Hits');
  const review = currentReview(game);
  const normalized = normalizeReview({ ...review, ...data, spotifyId: review.spotifyId });
  const stored = await catalog.upsertHitsTrack({
    ...normalized,
    musicbrainz_id: review.musicbrainzId,
    confidence: review.confidence
  });
  applyReview(game, normalized);
  review.confirmed = true;
  review.confirmedAt = Date.now();
  review.sourceStatus = 'confirmed';
  await saveGame(game);
  gameLog(game).info('hitster.data_confirmed', { spotifyId: review.spotifyId });
  return { ...publicGame(game), hitsReview: stored };
}

module.exports = { editHitsterHitsData, confirmHitsterHitsData };
