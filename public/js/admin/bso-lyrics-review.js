// Revisió manual de la lletra d'una entrada BSO: cerca a LRCLIB amb títol i artista editables, tria un candidat,
// marca la cançó sense lletra o esborra el registre (modal, com l'alta guiada).
import { api } from '/js/core/api.js';
import { esc } from '/js/core/format.js';

const BASE = '/api/hitster/soundtracks';
const STATUS = { found: 'Amb lletra', not_found: 'Sense lletra', instrumental: 'Instrumental', pending: 'Pendent' };
const json = (method, payload) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });

export function openLyricsReview(item, { onChanged } = {}) {
  const dialog = document.createElement('dialog');
  dialog.className = 'login-dialog bso-import-dialog';
  const state = { detail: null, track: item.trackTitle, artist: '', candidates: null, error: '', busy: false };
  const url = suffix => `${BASE}/${encodeURIComponent(item.id)}/lyrics${suffix}`;
  document.body.appendChild(dialog);

  const close = () => { dialog.close(); dialog.remove(); };
  const current = () => {
    const detail = state.detail;
    if (!detail) return '<p class="form-hint">Carregant...</p>';
    const preview = detail.status === 'found' ? `<pre class="lyrics-preview">${esc(detail.preview)}</pre>` : '';
    return `<p class="form-hint">Ara: <strong>${esc(STATUS[detail.status])}</strong>${detail.status === 'found' ? (detail.synced ? ' · sincronitzada' : ' · només text') : ''}${detail.source === 'manual' ? ' · triada a mà' : ''}</p>${preview}`;
  };
  const candidates = () => {
    if (!state.candidates) return '';
    if (!state.candidates.length) return '<p class="form-hint">Cap candidat amb lletra. Prova amb un altre títol o sense artista.</p>';
    return `<div class="bso-results">${state.candidates.map(c => `<div class="bso-result"><span><strong>${esc(c.trackName)}</strong><small>${esc(c.artistName)} · ${esc(c.albumName || '—')} · ${esc(c.duration || '?')} s · ${c.synced ? 'sincronitzada' : 'només text'}</small><small>${esc(c.preview)}</small></span><button class="button primary small-button" type="button" data-use="${esc(c.id)}">Usar aquesta</button></div>`).join('')}</div>`;
  };
  const render = () => {
    dialog.innerHTML = `<h2>Lletra · ${esc(item.trackTitle)}</h2><p class="form-hint">${esc(item.title)}</p>${current()}<label>Títol<input id="lyrics-track" value="${esc(state.track)}" autocomplete="off" /></label><label>Artista (buit = només per títol)<input id="lyrics-artist" value="${esc(state.artist)}" autocomplete="off" /></label><div class="bso-import-actions"><button class="button secondary" type="button" data-search ${state.busy ? 'disabled' : ''}>Cercar a LRCLIB</button></div>${state.error ? `<p class="settings-message is-error" role="alert">${esc(state.error)}</p>` : ''}${candidates()}<div class="bso-import-actions"><button class="button secondary" type="button" data-close>Tancar</button><button class="button secondary" type="button" data-none ${state.busy ? 'disabled' : ''}>Marcar sense lletra</button><button class="button secondary" type="button" data-instrumental ${state.busy ? 'disabled' : ''}>Marcar instrumental</button><button class="button secondary" type="button" data-delete ${state.busy ? 'disabled' : ''}>Esborrar</button></div>`;
    dialog.querySelector('[data-close]').addEventListener('click', close);
    dialog.querySelector('[data-search]').addEventListener('click', search);
    dialog.querySelector('#lyrics-track').addEventListener('keydown', event => { if (event.key === 'Enter') search(); });
    dialog.querySelector('#lyrics-artist').addEventListener('keydown', event => { if (event.key === 'Enter') search(); });
    dialog.querySelector('[data-none]').addEventListener('click', () => change({ method: 'PUT', body: { status: 'not_found' } }));
    dialog.querySelector('[data-instrumental]').addEventListener('click', () => change({ method: 'PUT', body: { status: 'instrumental' } }));
    dialog.querySelector('[data-delete]').addEventListener('click', () => change({ method: 'DELETE' }));
    dialog.querySelectorAll('[data-use]').forEach(button => button.addEventListener('click', () => change({ method: 'PUT', body: { lrclibId: Number(button.dataset.use) } })));
  };
  const keepInputs = () => { state.track = dialog.querySelector('#lyrics-track')?.value ?? state.track; state.artist = dialog.querySelector('#lyrics-artist')?.value ?? state.artist; };
  const run = async work => { keepInputs(); state.busy = true; state.error = ''; render(); try { await work(); } catch (error) { state.error = error.message; } state.busy = false; render(); };
  const search = () => run(async () => {
    const query = new URLSearchParams({ track: state.track, artist: state.artist });
    state.candidates = (await api(url(`/search?${query}`))).candidates;
  });
  const change = ({ method, body }) => run(async () => {
    state.detail = await api(url(''), body ? json(method, body) : { method });
    state.candidates = null;
    await onChanged?.();
  });

  dialog.addEventListener('cancel', () => dialog.remove());
  render();
  dialog.showModal();
  // L'artista de Spotify (no és al llistat) serveix de valor inicial de la cerca.
  api(`${BASE}/lookup?spotify=${encodeURIComponent(item.spotifyId)}`).then(data => { state.artist = data.track?.artist || ''; }).catch(() => {}).then(() => api(url(''))).then(detail => { keepInputs(); state.detail = detail; render(); }).catch(error => { state.error = error.message; render(); });
}
