// Alta guiada d'una entrada BSO a partir d'una cançó de Spotify i les dades de TMDB (modal per passos).
import { api } from '/js/core/api.js';
import { esc } from '/js/core/format.js';

const BASE = '/api/hitster/soundtracks';
const CAST_ROWS = 5;
const typeLabel = type => (type === 'series' ? 'Sèrie' : 'Pel·lícula');

export function openBsoImport({ onSaved } = {}) {
  const dialog = document.createElement('dialog');
  dialog.className = 'login-dialog bso-import-dialog';
  const state = { step: 'code', code: '', track: null, query: '', existing: null, results: [], draft: null, error: '', busy: false };
  document.body.appendChild(dialog);

  const close = () => { dialog.close(); dialog.remove(); };
  const errorLine = () => `<p class="settings-message is-error" role="alert">${esc(state.error)}</p>`;
  const trackSummary = () => state.track ? `<p class="form-hint"><strong>${esc(state.track.trackTitle)}</strong> · ${esc(state.track.artist)}<br /><small>${esc(state.track.albumTitle || 'Sense àlbum')}</small></p>` : '';
  const actions = html => `<div class="bso-import-actions">${html}</div>`;
  const cancel = '<button class="button secondary" type="button" data-cancel>Cancel·lar</button>';

  const views = {
    code: () => `<h2>Afegir cançó des de Spotify</h2><p class="form-hint">Enganxa el codi, la URI o l’enllaç de la cançó.</p><label>Codi de Spotify<input id="bso-code" value="${esc(state.code)}" placeholder="4eHbdreAnSOrDDsFfc4Fpm" autocomplete="off" /></label>${state.error ? errorLine() : ''}${actions(`${cancel}<button class="button primary" type="button" data-lookup ${state.busy ? 'disabled' : ''}>${state.busy ? 'Cercant...' : 'Cercar'}</button>`)}`,
    existing: () => `<h2>Aquesta cançó ja és al catàleg</h2>${trackSummary()}<p class="form-hint">Ara mateix: <strong>${esc(state.existing.title)}</strong> (${esc(typeLabel(state.existing.mediaType))}, ${esc(state.existing.releaseYear || '—')}). Vols actualitzar-ne les dades?</p>${actions(`${cancel}<button class="button primary" type="button" data-continue>Actualitzar</button>`)}`,
    results: () => `<h2>Cerca a TMDB</h2>${trackSummary()}<label>Text de cerca<input id="bso-query" value="${esc(state.query)}" autocomplete="off" /></label><div class="bso-import-actions"><button class="button secondary" type="button" data-search ${state.busy ? 'disabled' : ''}>Cercar</button></div>${state.error ? errorLine() : ''}<div class="bso-results">${state.results.length ? state.results.map((item, index) => `<button type="button" class="bso-result" data-pick="${index}">${item.posterUrl ? `<img src="${esc(item.posterUrl)}" alt="" loading="lazy" />` : '<span class="bso-no-poster"></span>'}<span><strong>${esc(item.title)}</strong><small>${esc(typeLabel(item.type))} · ${esc(item.year || '—')}</small></span></button>`).join('') : state.busy ? '' : '<p class="form-hint">Cap resultat. Prova amb un altre text.</p>'}</div>${actions(cancel)}`,
    confirm: () => {
      const draft = state.draft;
      const cast = Array.from({ length: CAST_ROWS }, (_, index) => draft.cast[index] || { actor: '', personaje: '' });
      return `<h2>Confirma les dades</h2>${trackSummary()}<p class="form-hint">${esc(typeLabel(draft.media_type))}${state.existing ? ' · s’actualitzarà l’entrada existent' : ''}</p><label>Títol<input data-f="title" value="${esc(draft.title)}" /></label><label>Títol localitzat<input data-f="localized_title" value="${esc(draft.localized_title || '')}" /></label><label>Any<input data-f="release_year" type="number" min="1800" max="2200" value="${esc(draft.release_year ?? '')}" /></label><label>${draft.media_type === 'series' ? 'Creadors' : 'Director(s)'} (separats per comes)<input data-f="directors" value="${esc(draft.directors.join(', '))}" /></label><div class="bso-cast">${cast.map((person, index) => `<div><input data-cast="actor" data-i="${index}" value="${esc(person.actor)}" placeholder="Actor" /><input data-cast="personaje" data-i="${index}" value="${esc(person.personaje)}" placeholder="Personatge" /></div>`).join('')}</div>${state.error ? errorLine() : ''}${actions(`${cancel}<button class="button primary" type="button" data-save ${state.busy ? 'disabled' : ''}>${state.busy ? 'Desant...' : 'Confirmar i desar'}</button>`)}`;
    }
  };

  const render = () => {
    dialog.innerHTML = views[state.step]();
    dialog.querySelector('[data-cancel]')?.addEventListener('click', close);
    dialog.querySelector('[data-lookup]')?.addEventListener('click', lookup);
    dialog.querySelector('#bso-code')?.addEventListener('keydown', event => { if (event.key === 'Enter') lookup(); });
    dialog.querySelector('[data-continue]')?.addEventListener('click', () => search(state.query));
    dialog.querySelector('[data-search]')?.addEventListener('click', () => search(dialog.querySelector('#bso-query').value));
    dialog.querySelector('#bso-query')?.addEventListener('keydown', event => { if (event.key === 'Enter') search(event.target.value); });
    dialog.querySelectorAll('[data-pick]').forEach(button => button.addEventListener('click', () => pick(state.results[Number(button.dataset.pick)])));
    dialog.querySelector('[data-save]')?.addEventListener('click', save);
  };
  const run = async work => { state.busy = true; state.error = ''; render(); try { await work(); } catch (error) { state.error = error.message; } state.busy = false; render(); };

  const lookup = () => {
    state.code = dialog.querySelector('#bso-code').value.trim();
    return run(async () => {
      const data = await api(`${BASE}/lookup?spotify=${encodeURIComponent(state.code)}`);
      Object.assign(state, { track: data.track, query: data.query, existing: data.existing });
      if (data.existing) { state.step = 'existing'; return; }
      await searchTmdb(data.query);
    });
  };
  const searchTmdb = async query => { state.query = query.trim(); state.results = []; state.step = 'results'; state.results = await api(`${BASE}/tmdb/search?query=${encodeURIComponent(state.query)}`); };
  const search = query => {
    state.query = query.trim();
    return run(() => searchTmdb(query));
  };
  const pick = item => run(async () => {
    const draft = await api(`${BASE}/tmdb/details?type=${encodeURIComponent(item.tmdbType)}&id=${encodeURIComponent(item.tmdbId)}`);
    state.draft = draft;
    state.step = 'confirm';
  });
  const save = () => {
    const field = name => dialog.querySelector(`[data-f="${name}"]`).value.trim();
    const cast = [...dialog.querySelectorAll('[data-cast="actor"]')].map(input => ({ actor: input.value.trim(), personaje: dialog.querySelector(`[data-cast="personaje"][data-i="${input.dataset.i}"]`).value.trim() })).filter(person => person.actor);
    const year = field('release_year');
    const entry = {
      ...state.draft,
      title: field('title'),
      localized_title: field('localized_title') || null,
      release_year: year ? Number(year) : null,
      directors: field('directors').split(',').map(name => name.trim()).filter(Boolean),
      cast,
      spotify_id: state.track.spotifyId,
      spotify_type: 'track',
      track_title: state.track.trackTitle,
      album_title: state.track.albumTitle,
      popularity: state.track.popularity
    };
    return run(async () => {
      await api(state.existing ? `${BASE}/${encodeURIComponent(state.existing.id)}` : BASE, { method: state.existing ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(entry) });
      close();
      await onSaved?.();
    });
  };

  dialog.addEventListener('cancel', () => dialog.remove());
  render();
  dialog.showModal();
}
