// Pas 2: font de cançons. Hitster BSO usa el catàleg intern; la resta, una playlist de Spotify.
import { api } from '/js/core/api.js';
import { hideLoading, showLoading } from '/js/core/dom.js';
import { adminUrl } from '/js/core/env.js';
import { esc } from '/js/core/format.js';
import { hasRoundSeconds, parse, playlistGameConfig, playlistIssue } from '/js/admin/wizard/config.js';
import { isCarreraBso, isDiscovery, isHitster, isHitsterHits, songLimits } from '/js/admin/wizard/state.js';
import { frame, json } from '/js/admin/wizard/ui.js';

const usesCatalog = w => (isHitster(w) && !isHitsterHits(w)) || isCarreraBso(w);

// Carrega les playlists de Spotify un cop per tipus de joc (Hitster BSO no en necessita).
export async function ensurePlaylists(w) {
  if (usesCatalog(w) || w.playlistsFor === w.gameType) return;
  showLoading('Carregant les playlists...');
  try {
    w.playlistLoadError = '';
    w.playlists = await api('/api/spotify/playlists');
  } catch (error) {
    w.playlists = [];
    w.playlistLoadError = error.message;
  } finally {
    hideLoading();
  }
  w.playlistsFor = w.gameType;
}

// La sala ja existeix: el pas 3 la fa servir i l'adreça passa a ser la de la sala.
function enterRoom(w, nav, game) {
  w.game = game;
  w.gameId = game.id;
  w.step = 3;
  history.replaceState(null, '', adminUrl(`?setup=${encodeURIComponent(game.id)}`));
  nav.step3();
}

// Envia la petició de creació amb el feedback comú (bloqueig del botó, missatge d'error i càrrega).
async function createRoom(w, nav, { button, loadingText, request, onCreated }) {
  const status = document.querySelector('#wizard-status');
  w.creating = true;
  button.disabled = true;
  status.textContent = '';
  showLoading(loadingText);
  try {
    const game = await api('/api/games', json(request()));
    if (onCreated) return onCreated(game);
    enterRoom(w, nav, game);
  } catch (error) {
    status.textContent = error.message;
    button.disabled = false;
  } finally {
    w.creating = false;
    hideLoading();
  }
}

function renderCatalogStep(w, nav) {
  frame(
    w,
    `<section class="panel wizard-panel"><div class="eyebrow">Pas 2</div><h2>${isCarreraBso(w) ? 'Catàleg de pel·lícules i sèries' : 'Catàleg Hitster BSO'}</h2><p class="form-hint" id="hitster-catalog-note">Comprovant les entrades actives del catàleg...</p><p class="form-hint wizard-error" id="wizard-status" role="alert"></p><div class="wizard-actions"><button class="button secondary" id="wizard-back" type="button">Enrere</button><button class="button primary" id="wizard-create" type="button" disabled>Crea la sala</button></div></section>`
  );
  document.querySelector('#wizard-back').addEventListener('click', () => {
    w.step = 1;
    nav.step1();
  });
  (async () => {
    const status = document.querySelector('#wizard-status');
    try {
      const entries = await api('/api/hitster/soundtracks?active=true');
      document.querySelector('#hitster-catalog-note').textContent = `S’utilitzaran les ${entries.length} entrades actives del catàleg BSO.`;
      const button = document.querySelector('#wizard-create');
      button.disabled = !entries.length;
      if (!entries.length) status.textContent = 'El catàleg no té cap entrada activa.';
      button.addEventListener('click', () => {
        if (w.creating || !entries.length) return;
        createRoom(w, nav, {
          button,
          loadingText: 'Creant la sala...',
          request: () => ({
            gameType: isCarreraBso(w) ? 'carrera' : 'hitster-bso',
            config: isCarreraBso(w)
              ? { carreraMode: 'bso', limitMode: w.config.limitMode, limit: parse(w.config.limit) }
              : { difficulty: w.config.difficulty, ...(hasRoundSeconds(w) ? { songSeconds: parse(w.config.roundSeconds) } : {}) },
            players: []
          })
        });
      });
    } catch (error) {
      status.textContent = error.message;
    }
  })();
}

const playlistRequest = w => {
  const selected = w.playlist;
  return {
    gameType: w.gameType,
    config: playlistGameConfig(w),
    playlistDisplay: w.playlistDisplay,
    playlistId: selected.id,
    playlistName: selected.name,
    playlistDescription: selected.description,
    spotifyUrl: selected.spotifyUrl,
    songCount: selected.songCount,
    players: [],
    cardFields: ['number', 'title', 'artist']
  };
};

const playlistDisplayHtml = w =>
  `<h2 class="wizard-subtitle">Mostrar la playlist</h2><div class="wizard-fields wizard-fields-single"><label class="wizard-check"><input type="checkbox" id="pd-show" ${
    w.playlistDisplay.show ? 'checked' : ''
  } /><span>Mostrar playlist</span></label><label class="wizard-check"><input type="checkbox" id="pd-only" ${
    w.playlistDisplay.onlyDiscovered ? 'checked' : ''
  } ${w.playlistDisplay.show ? '' : 'disabled'} /><span>Mostrar només cançons ja descobertes</span></label><small class="wizard-hint">${
    isDiscovery(w)
      ? 'Si es mostra, la pantalla de TV té un QR amb la llista de cançons.'
      : 'Si es mostra, els jugadors poden veure la llista de cançons des del cartró amb un botó a dalt a la dreta.'
  }</small></div>`;

function playlistItemHtml(w, item) {
  const issue = playlistIssue(w, item);
  const selected = w.playlist?.id === item.id && !issue;
  return `<button type="button" class="setup-playlist ${selected ? 'selected' : ''}" data-playlist="${esc(item.id)}" ${
    issue ? 'disabled aria-disabled="true"' : ''
  }><span><strong>${esc(item.name)}</strong><small>${esc(issue || item.description || 'Playlist de Spotify')}</small></span><b>${esc(
    item.songCount
  )} <small>cançons</small></b></button>`;
}

function renderPlaylistStep(w, nav) {
  const range = songLimits(w);
  const visiblePlaylists = () => {
    const query = w.search.trim().toLowerCase();
    return w.playlists.filter(item => !query || `${item.name} ${item.description || ''}`.toLowerCase().includes(query));
  };
  const listHtml = () => {
    const items = visiblePlaylists();
    if (items.length) return items.map(item => playlistItemHtml(w, item)).join('');
    return `<span class="empty">${w.playlists.length ? 'Cap playlist coincideix amb la cerca.' : w.playlistLoadError || 'No s’ha trobat cap playlist al teu compte de Spotify.'}</span>`;
  };
  const sampleNote = () =>
    range && w.playlist && Number(w.playlist.songCount) > range.max
      ? `Aquesta playlist té ${w.playlist.songCount} cançons: se’n triaran ${range.max} a l’atzar.`
      : '';
  const list = listHtml();
  if (w.playlist && playlistIssue(w, w.playlist)) w.playlist = null;
  if (w.playlistDisplayFor !== w.gameType) {
    w.playlistDisplayFor = w.gameType;
    w.playlistDisplay = { show: false, onlyDiscovered: false, ...(w.catalog.games.find(item => item.id === w.gameType)?.playlistDisplay || {}) };
  }
  const hitsNotice = isHitsterHits(w)
    ? '<p class="wizard-hint">MusicBrainz és un servei gratuït. Verificarem cada cançó abans de reproduir-la amb el correu de l’administrador; les cançons dubtoses s’ometran automàticament.</p>'
    : '';
  frame(
    w,
    `<section class="panel wizard-panel"><div class="eyebrow">Pas 2</div><h2>Quina música sona?</h2><div class="playlist-tools"><input type="search" id="playlist-search" placeholder="Cerca una playlist..." value="${esc(
      w.search
    )}" autocomplete="off" /></div><p class="form-hint" id="playlist-range">${esc(sampleNote())}</p>${hitsNotice}<div class="setup-playlist-list" id="setup-playlists">${list}</div>${playlistDisplayHtml(
      w
    )}<p class="form-hint wizard-error" id="wizard-status" role="alert"></p><div class="wizard-actions"><button class="button secondary" id="wizard-back" type="button">Enrere</button><button class="button primary" id="wizard-create" type="button" ${
      w.playlist ? '' : 'disabled'
    }>${isDiscovery(w) ? 'Crea la partida' : 'Crea la sala'}</button></div></section>`
  );
  document.querySelector('#wizard-back').addEventListener('click', () => {
    w.step = 1;
    nav.step1();
  });

  const pdShow = document.querySelector('#pd-show');
  const pdOnly = document.querySelector('#pd-only');
  pdShow?.addEventListener('change', () => {
    w.playlistDisplay.show = pdShow.checked;
    if (!pdShow.checked) {
      w.playlistDisplay.onlyDiscovered = false;
      pdOnly.checked = false;
    }
    pdOnly.disabled = !pdShow.checked;
  });
  pdOnly?.addEventListener('change', () => {
    w.playlistDisplay.onlyDiscovered = pdShow.checked && pdOnly.checked;
  });

  const bindPlaylists = () =>
    document.querySelectorAll('.setup-playlist:not([disabled])').forEach(button =>
      button.addEventListener('click', () => {
        w.playlist = w.playlists.find(item => item.id === button.dataset.playlist) || null;
        document.querySelectorAll('.setup-playlist').forEach(item => item.classList.toggle('selected', item === button));
        document.querySelector('#wizard-create').disabled = !w.playlist;
        document.querySelector('#wizard-status').textContent = '';
        document.querySelector('#playlist-range').textContent = sampleNote();
      })
    );
  const refreshList = () => {
    document.querySelector('#setup-playlists').innerHTML = listHtml();
    document.querySelector('#playlist-range').textContent = sampleNote();
    bindPlaylists();
  };
  document.querySelector('#playlist-search').addEventListener('input', event => {
    w.search = event.target.value;
    refreshList();
  });
  bindPlaylists();

  document.querySelector('#wizard-create').addEventListener('click', event => {
    if (!w.playlist || w.creating) return;
    createRoom(w, nav, {
      button: event.currentTarget,
      loadingText: isDiscovery(w) ? 'Creant la partida...' : 'Creant la sala...',
      request: () => playlistRequest(w),
      // Descobriment no té sala d'espera: va directe al control de la partida.
      onCreated: isDiscovery(w)
        ? game => {
            location.href = adminUrl(`?admin=${encodeURIComponent(game.id)}`);
          }
        : null
    });
  });
}

export function renderStep2(w, nav) {
  if (usesCatalog(w)) renderCatalogStep(w, nav);
  else renderPlaylistStep(w, nav);
}
