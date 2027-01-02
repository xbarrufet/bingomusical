export const carreraScreenPhase = data => (data.status === 'lobby' ? 'lobby' : 'playing');

export function carreraPromptLabel(data) {
  const status = data.carrera?.status;
  if (status === 'paused') return 'Cançó pausada';
  if (status === 'answering') return 'Cançó pausada · respostes obertes';
  if (status === 'won') return 'Resposta correcta';
  return 'Cançó en marxa';
}

export const carreraHasSong = data => Number(data.carrera?.round) > 0;

export function carreraScreenSolution(data) {
  const song = data.round?.song;
  return data.carrera?.status === 'won' && song?.title
    ? { image: song.cover, title: song.title, artist: song.artist, year: song.year, number: data.round.playlistNumber }
    : null;
}
