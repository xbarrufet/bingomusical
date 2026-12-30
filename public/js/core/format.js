// Formats purs (sense DOM ni xarxa), provables amb node --test.
export const esc = value => String(value).replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#039;','"':'&quot;'}[c]));

const hitsterPersonText = person => typeof person === 'string' ? person : person?.name || person?.actor || person?.character || person?.personaje || '';

const hitsterCastText = person => {
  if (typeof person === 'string') return person;
  const name = person?.name || person?.actor || '';
  const character = person?.character || person?.personaje || '';
  return character && name ? `${character} - ${name}` : name || character;
};

export const hitsterSolutionHtml = solution => {
  if (!solution) return '';
  if (solution.trackTitle || solution.artistName) return `<span class="hitster-solution-title">${esc(solution.trackTitle || '')} - ${esc(solution.releaseYear || '')}</span><span class="hitster-solution-director">${esc(solution.artistName || '')}</span>`;
  const directors = (Array.isArray(solution.directors) ? solution.directors : []).map(hitsterPersonText).filter(Boolean).join(', ');
  const cast = (Array.isArray(solution.cast) ? solution.cast : []).map(hitsterCastText).filter(Boolean);
  return `<span class="hitster-solution-title">${esc(solution.title || '')} - ${esc(solution.releaseYear || '')}</span>${directors ? `<span class="hitster-solution-director">Director: ${esc(directors)}</span>` : ''}${cast.length ? `<ul class="hitster-solution-cast">${cast.map(person => `<li>${esc(person)}</li>`).join('')}</ul>` : ''}`;
};

export const gameStateLabel = status => ({ preparing: 'Preparant', lobby: 'Esperant jugadors', playing: 'En joc', paused: 'Partida pausada', revealing: 'Revelant cançó', reconnecting: 'Reconectant', finished: 'Partida finalitzada' }[status] || 'Bingo Musical');
