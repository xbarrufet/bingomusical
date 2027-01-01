// Família d'un joc (`bingo` | `hitster` | `karaoke`): la calcula el servidor (games-catalog.js) i arriba a cada partida i al
// catàleg. Les vistes decideixen per família, mai per llistes de tipus de joc.
export const familyOf = game => game?.family || 'bingo';
export const isHitster = game => familyOf(game) === 'hitster';
export const isKaraoke = game => familyOf(game) === 'karaoke';
