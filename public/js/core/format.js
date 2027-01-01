// Formats purs (sense DOM ni xarxa), provables amb node --test.
export const esc = value => String(value).replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#039;','"':'&quot;'}[c]));

const hitsterPersonText = person => typeof person === 'string' ? person : person?.name || person?.actor || person?.character || person?.personaje || '';

const hitsterCastText = person => {
  if (typeof person === 'string') return person;
  const name = person?.name || person?.actor || '';
  const character = person?.character || person?.personaje || '';
  return character && name ? `${character} - ${name}` : name || character;
};

// Una ronda és revelada quan el seu estat no és `answering` (`revealed` o, a Hitster, `confirmed`).
export const isRoundRevealed = round => Boolean(round) && round.status !== 'answering';
// Ronda actual de Hitster amb les seves dades pròpies (`round.hitster`) al mateix nivell; `null` si no n'hi ha.
export const hitsterRoundOf = data => (data?.round ? { ...data.round, ...data.round.hitster } : null);
export const hitsterKindLabel = solution => ({ movie: 'Pel·lícula', series: 'Sèrie', artista: 'Solista', grupo: 'Banda' }[solution?.mediaType || solution?.artistType] || '');

export const hitsterCreditsHtml = solution => {
  const directors = (Array.isArray(solution?.directors) ? solution.directors : []).map(hitsterPersonText).filter(Boolean).join(', ');
  const cast = (Array.isArray(solution?.cast) ? solution.cast : []).map(hitsterCastText).filter(Boolean);
  return `${directors ? `<span class="hitster-solution-director">Director: ${esc(directors)}</span>` : ''}${cast.length ? `<ul class="hitster-solution-cast">${cast.map(person => `<li>${esc(person)}</li>`).join('')}</ul>` : ''}`;
};

export const TMDB_ATTRIBUTION = 'This product uses the TMDB API but is not endorsed or certified by TMDB.';

// Informació gran i centrada per a la TV un cop revelada la ronda (nom, director, any i personatges - actors).
export const hitsterInfoHtml = solution => {
  const kind = hitsterKindLabel(solution);
  const kindHtml = kind ? `<span class="hitster-info-kind">${esc(kind)}</span>` : '';
  if (solution?.trackTitle || solution?.artistName) return kindHtml;
  const directors = (Array.isArray(solution?.directors) ? solution.directors : []).map(hitsterPersonText).filter(Boolean).join(', ');
  const cast = (Array.isArray(solution?.cast) ? solution.cast : []).map(hitsterCastText).filter(Boolean);
  const poster = solution?.posterUrl ? `<img class="hitster-info-poster" src="${esc(solution.posterUrl)}" alt="" />` : '';
  const text = `${kindHtml}<span class="hitster-info-title">${esc(solution?.title || '')}</span>${directors ? `<span class="hitster-info-director">Director: ${esc(directors)}</span>` : ''}${solution?.releaseYear ? `<span class="hitster-info-year">${esc(solution.releaseYear)}</span>` : ''}${cast.length ? `<ul class="hitster-info-cast">${cast.map(person => `<li>${esc(person)}</li>`).join('')}</ul>` : ''}`;
  // Atribució obligatòria de TMDB quan es mostren les seves dades o imatges.
  const attribution = `<span class="hitster-info-attribution">${esc(TMDB_ATTRIBUTION)}</span>`;
  return `<div class="hitster-info-body">${poster}<div class="hitster-info-text">${text}</div></div>${attribution}`;
};

export const hitsterSolutionHtml = solution => {
  if (!solution) return '';
  const kind = hitsterKindLabel(solution);
  const kindHtml = kind ? `<span class="hitster-solution-kind">${esc(kind)}</span>` : '';
  if (solution.trackTitle || solution.artistName) return `${kindHtml}<span class="hitster-solution-title">${esc(solution.trackTitle || '')} - ${esc(solution.releaseYear || '')}</span><span class="hitster-solution-director">${esc(solution.artistName || '')}</span>`;
  return `${kindHtml}<span class="hitster-solution-title">${esc(solution.title || '')} - ${esc(solution.releaseYear || '')}</span>${hitsterCreditsHtml(solution)}`;
};

export const gameStateLabel = status => ({ preparing: 'Preparant', lobby: 'Esperant jugadors', playing: 'En joc', paused: 'Partida pausada', revealing: 'Revelant cançó', reconnecting: 'Reconectant', finished: 'Partida finalitzada' }[status] || 'Bingo Musical');

// Estat visual d'un jugador a Hitster: durant la ronda «waiting»/«answered»; revelada «correct»/«incorrect»/«pending».
const HITSTER_STATE_ICONS = { waiting: '…', answered: '✓', correct: '✓', incorrect: '✕', pending: '?' };
const HITSTER_STATE_LABELS = { waiting: 'Pendent', answered: 'Contestat', correct: 'Correcta', incorrect: 'Incorrecta', pending: 'A validar' };
export const hitsterPlayerState = (round, answer) => {
  if (!round) return 'waiting';
  if (round.status === 'answering') return answer || round.answeredPlayerIds?.includes(answer?.playerId) ? 'answered' : 'waiting';
  if (!answer) return 'incorrect';
  const status = answer.validationStatus || answer.status;
  return status === 'correct' ? 'correct' : status === 'pending' ? 'pending' : 'incorrect';
};
// `toggleFor`: id del jugador; si hi és (ronda revelada i amb resposta), la insígnia és un botó que alterna correcta/incorrecta.
export const hitsterStateBadge = (state, toggleFor = null) => {
  const label = HITSTER_STATE_LABELS[state];
  if (toggleFor && ['correct', 'incorrect', 'pending'].includes(state))
    return `<button type="button" class="hitster-state-badge is-toggle state-${state}" data-toggle-player="${esc(toggleFor)}" data-toggle-correct="${state === 'correct' ? 'false' : 'true'}" title="${label} · clica per canviar" aria-label="${label}. Clica per canviar">${HITSTER_STATE_ICONS[state]}</button>`;
  return `<span class="hitster-state-badge state-${state}" title="${label}" aria-label="${label}">${HITSTER_STATE_ICONS[state]}</span>`;
};
