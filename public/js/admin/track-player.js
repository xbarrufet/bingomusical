// Control de reproducció de cançons a Settings: Play/Pausa per fila, una sola cançó sonant alhora.
import { api } from '/js/core/api.js';
import { esc } from '/js/core/format.js';

const state = { playingId: null, busyId: null, errors: new Map() };

const post = (path, payload) =>
  api(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload || {}) });

// HTML del botó (i de l'avís d'error de la fila) per a una cançó de Spotify.
export function playControl(spotifyId) {
  const id = esc(spotifyId);
  const playing = state.playingId === spotifyId;
  const error = state.errors.get(spotifyId);
  return `<button class="button secondary small-button play-button${playing ? ' is-playing' : ''}" type="button" data-play="${id}" aria-pressed="${playing}" aria-label="${playing ? 'Pausar' : 'Reproduir'} la cançó" title="${playing ? 'Pausar' : 'Reproduir'}" ${state.busyId === spotifyId ? 'disabled' : ''}>${playing ? '&#10074;&#10074;' : '&#9654;'}</button>${error ? `<small class="play-error" role="alert">${esc(error)}</small>` : ''}`;
}

// Enllaça els botons dins `root`; `refresh` torna a pintar la llista amb l'estat nou.
export function bindPlayControls(root, refresh) {
  root.querySelectorAll('[data-play]').forEach(button => button.addEventListener('click', () => toggle(button.dataset.play, refresh)));
}

async function toggle(spotifyId, refresh) {
  const wasPlaying = state.playingId === spotifyId;
  state.errors.delete(spotifyId);
  state.busyId = spotifyId;
  refresh();
  try {
    if (wasPlaying) {
      await post('/api/spotify/pause');
      state.playingId = null;
    } else {
      await post('/api/spotify/play-track', { spotifyId });
      state.playingId = spotifyId;
    }
  } catch (error) {
    state.errors.set(spotifyId, error.message);
  }
  state.busyId = null;
  refresh();
}
