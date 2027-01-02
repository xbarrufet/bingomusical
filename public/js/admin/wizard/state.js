// Estat de l'assistent de creació de partida i preguntes sobre el joc triat. Sense DOM: es pot provar sol.
export function createWizard(existingId = '') {
  return {
    step: existingId ? 3 : 1,
    gameType: 'bingo',
    gameGroup: 'bingo',
    gameSelections: { bingo: 'bingo', hitster: 'hitster-bso', carrera: 'carrera-bso' },
    config: { rows: '', columns: '', numbersPerRow: '', carreraMode: 'standard' },
    playlist: null,
    gameId: existingId,
    game: null,
    catalog: null,
    playlists: [],
    playlistLoadError: '',
    playlistsFor: null,
    playlistDisplay: null,
    playlistDisplayFor: null,
    search: '',
    starting: false,
    creating: false
  };
}

export const gameDef = w => w.catalog?.games.find(item => item.id === w.gameType);
export const isDiscovery = w => gameDef(w)?.usesPlayers === false;
// Sense catàleg (partida ja creada) la família ve de la pròpia partida.
export const isHitster = w => (w.catalog ? gameDef(w) : w.game)?.family === 'hitster';
export const isHitsterHits = w => w.gameType === 'hitster-hits';
export const isCarrera = w => ['carrera', 'carrera-bso'].includes(w.gameType);
export const isCarreraBso = w => w.gameType === 'carrera-bso' || (w.gameType === 'carrera' && w.config.carreraMode === 'bso');
export const songLimits = w => gameDef(w)?.playlistLimits || null;
