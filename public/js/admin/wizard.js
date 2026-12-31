// Assistent de creació de partida (3 passos).
import { api } from '/js/core/api.js';
import { auth } from '/js/core/auth.js';
import { hideLoading, showLoading } from '/js/core/dom.js';
import { adminUrl, app, homeUrl, isAdminPc } from '/js/core/env.js';
import { esc } from '/js/core/format.js';
import { poll } from '/js/core/state.js';
import { runLyricsPrefetch } from '/js/lyrics-prefetch.js';
import { launchLinkedTv, pairTvDialog } from '/js/screen/pairing.js';

export async function wizardView(existingId = '') {
  document.title = 'Nova partida · Bingo Musical';
  const json = body => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const steps = ['Joc i configuració', 'Font de cançons', 'Inici del joc'];
  const wizard = { step: existingId ? 3 : 1, gameType: 'bingo', gameGroup: 'bingo', gameSelections: { bingo: 'bingo', hitster: 'hitster-bso' }, config: { rows: '', columns: '', numbersPerRow: '', lyrics: 'after-reveal', lyricsOn: true, blockId: '' }, playlist: null, block: null, gameId: existingId, game: null };
  let catalog = null; let playlists = []; let playlistLoadError = ''; let starting = false; let creating = false;
  const gameDef = () => catalog?.games.find(item => item.id === wizard.gameType);
  const isDiscovery = () => gameDef()?.usesPlayers === false;
  const isHitster = () => ['hitster-bso', 'hitster-music', 'hitster-custom'].includes(wizard.gameType);
  const isHitsterMusic = () => wizard.gameType === 'hitster-music';
  const isHitsterCustom = () => wizard.gameType === 'hitster-custom';
  showLoading('Preparant la partida...');
  try {
    if (existingId) {
      wizard.game = await api(`/api/games/${existingId}`);
      if (wizard.game.status === 'playing') { location.href = adminUrl(`?admin=${encodeURIComponent(existingId)}`); return; }
      wizard.gameId = wizard.game.id;
    } else {
      if (!await auth.ensureAdminReady()) { location.href = homeUrl; return; }
      catalog = await api('/api/games/catalog');
      const defaults = catalog.games.find(item => item.id === 'bingo').defaults; wizard.playlistDisplay = { ...catalog.games.find(item => item.id === 'discovery').playlistDisplay };
      const hitsterDefaults = catalog.games.find(item => item.id === 'hitster-bso')?.defaults || { difficulty: 'basic', songSeconds: 25 };
      const discoveryDefaults = catalog.games.find(item => item.id === 'discovery').defaults;
      wizard.config = { rows: String(defaults.rows), columns: String(defaults.columns), numbersPerRow: String(defaults.numbersPerRow), difficulty: hitsterDefaults.difficulty, songSeconds: String(hitsterDefaults.songSeconds), lyrics: !defaults.lyrics || defaults.lyrics === 'off' ? 'after-reveal' : defaults.lyrics, lyricsOn: defaults.lyrics !== 'off', songLimitEnabled: discoveryDefaults.songLimitEnabled ?? true, songLimit: String(discoveryDefaults.songLimit ?? 90) };
    }
  } finally { hideLoading(); }

  const limits = catalog?.limits.bingo; const gameDefinition = () => catalog?.games.find(item => item.id === wizard.gameType);
  const songLimits = () => gameDefinition()?.playlistLimits || null;
  let playlistsFor = null;
  const ensurePlaylists = async () => {
    if (isHitster() && !isHitsterCustom()) return;
    if (playlistsFor === wizard.gameType) return;
    showLoading('Carregant les playlists...');
    try { playlistLoadError = ''; playlists = await api(`/api/spotify/playlists?gameType=${encodeURIComponent(wizard.gameType)}&limits=off`); } catch (error) { playlists = []; playlistLoadError = error.message; } finally { hideLoading(); }
    playlistsFor = wizard.gameType;
  };
  const parse = value => /^\s*\d+\s*$/.test(String(value)) ? Number.parseInt(value, 10) : NaN;
  const numericConfig = () => ({ rows: parse(wizard.config.rows), columns: parse(wizard.config.columns), numbersPerRow: parse(wizard.config.numbersPerRow) });
  const configErrors = () => {
    if (isDiscovery()) {
      const songLimit = parse(wizard.config.songLimit);
      return wizard.config.songLimitEnabled && (!Number.isInteger(songLimit) || songLimit < 1)
        ? { songLimit: 'Introdueix un enter d’1 o més' }
        : {};
    }
    if (isHitster()) { const seconds = parse(wizard.config.songSeconds); return !['basic', 'expert'].includes(wizard.config.difficulty) || !Number.isInteger(seconds) || seconds < 1 || seconds > 600 ? { songSeconds: 'Introdueix una dificultat vàlida i una durada entre 1 i 600 segons' } : {}; }
    const { rows, columns, numbersPerRow } = numericConfig(); const errors = {};
    if (!Number.isInteger(rows) || rows < limits.rows.min || rows > limits.rows.max) errors.rows = `Introdueix un enter entre ${limits.rows.min} i ${limits.rows.max}`;
    if (!Number.isInteger(columns) || columns < limits.columns.min || columns > limits.columns.max) errors.columns = `Introdueix un enter entre ${limits.columns.min} i ${limits.columns.max}`;
    if (!Number.isInteger(numbersPerRow) || numbersPerRow < 1) errors.numbersPerRow = 'Introdueix un enter d’1 o més';
    if (!errors.columns && !errors.numbersPerRow && numbersPerRow > columns) errors.numbersPerRow = `No pot superar les columnes (${columns})`;
    if (!errors.rows && !errors.columns && !errors.numbersPerRow && rows * numbersPerRow < columns) errors.numbersPerRow = `El cartró (${rows * numbersPerRow} cançons) no cobreix les ${columns} columnes`;
    return errors;
  };
  const playlistIssue = item => {
    const { rows, columns, numbersPerRow } = numericConfig(); const count = Number(item.songCount) || 0;
    const range = songLimits();
    if (range && count < range.min) return `Ha de tenir almenys ${range.min} cançons`;
    if (isDiscovery()) return '';
    if (count < columns) return `Necessita almenys ${columns} cançons (una per columna)`;
    if (count < rows * numbersPerRow) return `Necessita almenys ${rows * numbersPerRow} cançons per al cartró`;
    return '';
  };
  const stepper = () => `<ol class="wizard-steps">${steps.map((label, index) => `<li class="${index + 1 === wizard.step ? 'is-current' : ''} ${index + 1 < wizard.step ? 'is-done' : ''}"><b>${index + 1}</b><span>${esc(label)}</span></li>`).join('')}</ol>`;
  const frame = (title, content) => { app.innerHTML = `<main class="setup-page wizard-page"><div class="wizard-brand"><img src="/imgs/bingo_logo_icon.png" alt="Bingo Musical" /><h1><span>Nova</span> <em>Partida</em></h1></div>${wizard.step === 3 ? `<div class="host-actions wizard-host-actions">${isAdminPc ? '<button class="button secondary" id="launch-tv" type="button">Llençar SmartTV</button>' : ''}<button class="button secondary" id="pair-tv" type="button">Vincular TV</button></div>` : ''}${stepper()}${content}</main>`; };

  const previewHtml = () => {
    const { rows, columns, numbersPerRow } = numericConfig();
    if (!Number.isInteger(rows) || !Number.isInteger(columns) || !Number.isInteger(numbersPerRow) || rows < 1 || columns < 1 || rows > 12 || columns > 30) return '';
    const cells = [];
    for (let row = 0; row < rows; row++) {
      const filled = new Set(Array.from({ length: Math.min(numbersPerRow, columns) }, (_, index) => (Math.floor(index * columns / Math.max(numbersPerRow, 1)) + row) % columns));
      for (let column = 0; column < columns; column++) cells.push(`<i class="${filled.has(column) ? 'is-filled' : ''}"></i>`);
    }
    return `<div class="wizard-preview" style="--preview-columns:${columns}" aria-hidden="true">${cells.join('')}</div>`;
  };

  const lyricsModes = [['after-reveal', 'Després de revelar la cançó'], ['always', 'Sempre, des que sona'], ['off', 'Sense lletra']];
  const renderStep1 = () => {
      const groups = [{ id: 'bingo', label: 'Bingo', image: '/icons/bola_bingo_small.png' }, { id: 'hitster', label: 'Hitster', image: '/icons/grid_hitster_small.png' }];
      const variants = { bingo: [['bingo', 'Cartró digital'], ['discovery', 'Sense cartrons']], hitster: [['hitster-bso', 'BSO'], ['hitster-custom', 'Hits']] };
      wizard.gameGroup = isHitster() ? 'hitster' : 'bingo';
      const gameCards = groups.map(item => `<button type="button" class="wizard-game ${wizard.gameGroup === item.id ? 'selected' : ''}" data-group="${item.id}" aria-pressed="${wizard.gameGroup === item.id}"><img src="${item.image}" alt="" /><strong>${item.label}</strong></button>`).join('');
      const variantButtons = variants[wizard.gameGroup].map(([id, label]) => `<button type="button" class="wizard-variant ${wizard.gameType === id ? 'selected' : ''}" data-variant="${id}" aria-pressed="${wizard.gameType === id}">${label}</button>`).join('');
      frame('Nova partida', `<section class="panel wizard-panel"><div class="wizard-step-label">Pas 1 · Joc i configuració</div><h2>Quin joc vols jugar?</h2><div class="wizard-games" role="group" aria-label="Tria un joc">${gameCards}</div><div class="wizard-variant-wrap"><h3 id="wizard-variant-title">Quina opció de ${wizard.gameGroup === 'bingo' ? 'Bingo' : 'Hitster'} vols?</h3><div class="wizard-variants" role="group" aria-labelledby="wizard-variant-title">${variantButtons}</div></div><div id="discovery-config" ${isDiscovery() ? '' : 'hidden'}><h2 class="wizard-subtitle">Configuració de Descobriment</h2><div class="wizard-fields wizard-fields-single"><label class="wizard-check"><input type="checkbox" id="cfg-songLimitEnabled" ${wizard.config.songLimitEnabled ? 'checked' : ''} /><span>Limitar el nombre de cançons</span></label><label class="wizard-field"><span>Nombre de cançons</span><input type="number" inputmode="numeric" min="1" step="1" id="cfg-songLimit" value="${esc(wizard.config.songLimit)}" ${wizard.config.songLimitEnabled ? '' : 'disabled'} /><small class="wizard-error" id="err-songLimit" role="alert"></small></label></div></div><div id="bingo-config" ${isDiscovery() || isHitster() ? 'hidden' : ''}><h2 class="wizard-subtitle">Configuració del Bingo</h2><div class="wizard-fields">${[['rows', 'Files'], ['columns', 'Columnes'], ['numbersPerRow', 'Caselles amb cançó per fila']].map(([key, label]) => `<label class="wizard-field"><span>${label}</span><input type="number" inputmode="numeric" min="1" step="1" id="cfg-${key}" data-config="${key}" value="${esc(wizard.config[key])}" /><small class="wizard-error" id="err-${key}" role="alert"></small></label>`).join('')}</div></div><div id="hitster-config" ${isHitster() ? '' : 'hidden'}><h2 class="wizard-subtitle">Configuració de ${isHitsterMusic() ? 'Hitster musical' : isHitsterCustom() ? 'Hits' : 'Hitster BSO'}</h2><div class="wizard-fields"><label class="wizard-field"><span>Dificultat</span><select id="cfg-difficulty"><option value="basic" ${wizard.config.difficulty === 'basic' ? 'selected' : ''}>Basic</option><option value="expert" ${wizard.config.difficulty === 'expert' ? 'selected' : ''}>Expert</option></select></label><label class="wizard-field"><span>Segons de cançó</span><input type="number" inputmode="numeric" min="1" max="600" step="1" id="cfg-songSeconds" value="${esc(wizard.config.songSeconds)}" /><small class="wizard-error" id="err-songSeconds" role="alert"></small></label></div></div><div id="lyrics-config" ${isDiscovery() || isHitster() ? 'hidden' : ''}><h2 class="wizard-subtitle">Lletra a la pantalla</h2><div class="wizard-fields wizard-fields-single"><label class="wizard-check"><input type="checkbox" id="cfg-lyrics-on" ${wizard.config.lyricsOn ? 'checked' : ''} /><span>Mostrar lletra</span></label><label class="wizard-field" id="lyrics-timing" ${wizard.config.lyricsOn ? '' : 'hidden'}><span>Quan es mostra la lletra de la cançó?</span><select id="cfg-lyrics" data-lyrics>${lyricsModes.filter(([value]) => value !== 'off').map(([value, label]) => `<option value="${value}" ${value === wizard.config.lyrics ? 'selected' : ''}>${label}</option>`).join('')}</select><small class="wizard-hint">Les lletres es descarreguen d’LRCLIB abans de començar.</small></label></div></div><div id="bingo-preview" ${isDiscovery() || isHitster() ? 'hidden' : ''}><p class="form-hint" id="wizard-summary"></p><div id="wizard-preview-slot"></div></div><div class="wizard-actions"><a class="button secondary" href="${homeUrl}">Cancel·la</a><button class="button primary" id="wizard-next" type="button">Següent</button></div></section>`);
    const refresh = () => {
      const errors = configErrors();
      for (const key of ['rows', 'columns', 'numbersPerRow']) { const input = document.querySelector(`#cfg-${key}`); input.classList.toggle('is-invalid', Boolean(errors[key])); document.querySelector(`#err-${key}`).textContent = errors[key] || ''; }
      if (isHitster()) { document.querySelector('#cfg-songSeconds').classList.toggle('is-invalid', Boolean(errors.songSeconds)); document.querySelector('#err-songSeconds').textContent = errors.songSeconds || ''; }
      if (isDiscovery()) { const input = document.querySelector('#cfg-songLimit'); input.classList.toggle('is-invalid', Boolean(errors.songLimit)); document.querySelector('#err-songLimit').textContent = errors.songLimit || ''; }
      const { rows, numbersPerRow } = numericConfig();
      if (isDiscovery() || isHitster()) { document.querySelector('#wizard-next').disabled = Object.keys(errors).length > 0; return; }
      document.querySelector('#wizard-summary').textContent = Object.keys(errors).length ? '' : `${rows * numbersPerRow} cançons per cartró (${numbersPerRow} per fila).`;
      document.querySelector('#wizard-preview-slot').innerHTML = Object.keys(errors).length ? '' : previewHtml();
      document.querySelector('#wizard-next').disabled = Object.keys(errors).length > 0;
    };
    document.querySelectorAll('.wizard-game').forEach(button => button.addEventListener('click', () => { wizard.gameGroup = button.dataset.group; wizard.gameType = wizard.gameSelections[wizard.gameGroup]; renderStep1(); }));
    document.querySelectorAll('.wizard-variant').forEach(button => button.addEventListener('click', () => { wizard.gameType = button.dataset.variant; wizard.gameSelections[wizard.gameGroup] = wizard.gameType; renderStep1(); }));
    document.querySelectorAll('[data-config]').forEach(input => input.addEventListener('input', () => { wizard.config[input.dataset.config] = input.value; refresh(); }));
    document.querySelector('#cfg-difficulty').addEventListener('change', event => { wizard.config.difficulty = event.target.value; refresh(); });
    document.querySelector('#cfg-lyrics').addEventListener('change', event => { wizard.config.lyrics = event.target.value; });
    document.querySelector('#cfg-lyrics-on').addEventListener('change', event => { wizard.config.lyricsOn = event.target.checked; document.querySelector('#lyrics-timing').hidden = !event.target.checked; });
    document.querySelector('#cfg-songSeconds').addEventListener('input', event => { wizard.config.songSeconds = event.target.value; refresh(); });
    document.querySelector('#cfg-songLimitEnabled').addEventListener('change', event => { wizard.config.songLimitEnabled = event.target.checked; document.querySelector('#cfg-songLimit').disabled = !event.target.checked; refresh(); });
    document.querySelector('#cfg-songLimit').addEventListener('input', event => { wizard.config.songLimit = event.target.value; refresh(); });
    document.querySelector('#wizard-next').addEventListener('click', async () => { if (Object.keys(configErrors()).length) return; await ensurePlaylists(); wizard.step = 2; renderStep2(); });
    refresh();
  };

  const renderStep2 = () => {
    if (isHitster() && !isHitsterCustom()) {
      if (isHitsterMusic()) {
        frame('Nova partida', `<section class="panel wizard-panel"><div class="eyebrow">Pas 2</div><h2>Quin bloc musical?</h2><p class="form-hint" id="hitster-catalog-note">Comprovant els blocs actius...</p><div class="setup-playlist-list" id="hitster-blocks"></div><p class="form-hint wizard-error" id="wizard-status" role="alert"></p><div class="wizard-actions"><button class="button secondary" id="wizard-back" type="button">Enrere</button><button class="button primary" id="wizard-create" type="button" disabled>Crea la sala</button></div></section>`);
        document.querySelector('#wizard-back').addEventListener('click', () => { wizard.step = 1; renderStep1(); });
        (async () => { try { const blocks = await api('/api/hitster/music/blocks?active=true'); document.querySelector('#hitster-catalog-note').textContent = blocks.length ? 'Selecciona el bloc de cançons per aquesta partida.' : 'No hi ha cap bloc musical actiu.'; document.querySelector('#hitster-blocks').innerHTML = blocks.map(item => `<button type="button" class="setup-playlist" data-block="${esc(item.id)}"><span><strong>${esc(item.name)}</strong><small>Bloc musical Hitster</small></span><b>${item.trackCount} <small>cançons</small></b></button>`).join('') || '<span class="empty">No hi ha blocs disponibles.</span>'; document.querySelectorAll('[data-block]').forEach(button => button.addEventListener('click', () => { wizard.block = blocks.find(item => item.id === button.dataset.block); wizard.config.blockId = wizard.block.id; document.querySelectorAll('[data-block]').forEach(item => item.classList.toggle('selected', item === button)); document.querySelector('#wizard-create').disabled = false; })); const button = document.querySelector('#wizard-create'); button.addEventListener('click', async () => { if (!wizard.block || creating) return; creating = true; button.disabled = true; showLoading('Creant la sala...'); try { const game = await api('/api/games', json({ gameType: 'hitster-music', config: { difficulty: wizard.config.difficulty, songSeconds: parse(wizard.config.songSeconds), blockId: wizard.block.id }, players: [] })); wizard.game = game; wizard.gameId = game.id; wizard.step = 3; history.replaceState(null, '', adminUrl(`?setup=${encodeURIComponent(game.id)}`)); renderStep3(); } catch (error) { document.querySelector('#wizard-status').textContent = error.message; button.disabled = false; } finally { creating = false; hideLoading(); } }); } catch (error) { document.querySelector('#wizard-status').textContent = error.message; } })();
        return;
      }
      frame('Nova partida', `<section class="panel wizard-panel"><div class="eyebrow">Pas 2</div><h2>Catàleg Hitster BSO</h2><p class="form-hint" id="hitster-catalog-note">Comprovant les entrades actives del catàleg...</p><p class="form-hint wizard-error" id="wizard-status" role="alert"></p><div class="wizard-actions"><button class="button secondary" id="wizard-back" type="button">Enrere</button><button class="button primary" id="wizard-create" type="button" disabled>Crea la sala</button></div></section>`);
      document.querySelector('#wizard-back').addEventListener('click', () => { wizard.step = 1; renderStep1(); });
      (async () => { try { const entries = await api('/api/hitster/soundtracks?active=true'); document.querySelector('#hitster-catalog-note').textContent = `S’utilitzaran totes les ${entries.length} entrades actives del catàleg Hitster.`; const button = document.querySelector('#wizard-create'); button.disabled = !entries.length; if (!entries.length) document.querySelector('#wizard-status').textContent = 'El catàleg no té cap entrada activa.'; button.addEventListener('click', async () => { if (creating || !entries.length) return; creating = true; button.disabled = true; showLoading('Creant la sala...'); try { const game = await api('/api/games', json({ gameType: 'hitster-bso', config: { difficulty: wizard.config.difficulty, songSeconds: parse(wizard.config.songSeconds) }, players: [] })); wizard.game = game; wizard.gameId = game.id; wizard.step = 3; history.replaceState(null, '', adminUrl(`?setup=${encodeURIComponent(game.id)}`)); renderStep3(); } catch (error) { document.querySelector('#wizard-status').textContent = error.message; button.disabled = false; } finally { creating = false; hideLoading(); } }); } catch (error) { document.querySelector('#wizard-status').textContent = error.message; } })();
      return;
    }
    const range = songLimits();
    if (wizard.filterLimits === undefined) wizard.filterLimits = true;
    wizard.search = wizard.search || '';
    const visiblePlaylists = () => {
      const query = wizard.search.trim().toLowerCase();
      return playlists.filter(item => (!range || !wizard.filterLimits || (Number(item.songCount) >= range.min && Number(item.songCount) <= range.max)) && (!query || `${item.name} ${item.description || ''}`.toLowerCase().includes(query)));
    };
    const listHtml = () => {
      const items = visiblePlaylists();
      if (items.length) return items.map(item => { const issue = playlistIssue(item); const selected = wizard.playlist?.id === item.id && !issue; return `<button type="button" class="setup-playlist ${selected ? 'selected' : ''}" data-playlist="${esc(item.id)}" ${issue ? 'disabled aria-disabled="true"' : ''}><span><strong>${esc(item.name)}</strong><small>${esc(issue || item.description || 'Playlist de Spotify')}</small></span><b>${esc(item.songCount)} <small>cançons</small></b></button>`; }).join('');
      return `<span class="empty">${playlists.length ? 'Cap playlist coincideix amb la cerca o el filtre.' : playlistLoadError || 'No s’ha trobat cap playlist al teu compte de Spotify.'}</span>`;
    };
    const notice = () => range ? (wizard.filterLimits ? `Filtre actiu: només es mostren les playlists amb entre ${range.min} i ${range.max} cançons.` : `Filtre desactivat: es mostren totes les playlists, també les de fora de ${range.min}–${range.max} cançons.`) : 'Aquest joc no té límit de cançons: es mostren totes les teves playlists.';
    const sampleNote = () => range && wizard.playlist && Number(wizard.playlist.songCount) > range.max ? ` Aquesta playlist té ${wizard.playlist.songCount} cançons: se’n triaran ${range.max} a l’atzar.` : '';
    const list = listHtml();
    if (wizard.playlist && playlistIssue(wizard.playlist)) wizard.playlist = null;
    if (wizard.playlistDisplayFor !== wizard.gameType) { wizard.playlistDisplayFor = wizard.gameType; wizard.playlistDisplay = { show: false, onlyDiscovered: false, ...(catalog.games.find(item => item.id === wizard.gameType)?.playlistDisplay || {}) }; }
    const customNotice = isHitsterCustom() ? '<p class="wizard-hint">MusicBrainz és un servei gratuït. Verificarem cada cançó abans de reproduir-la amb el correu de l’administrador; les cançons dubtoses s’ometran automàticament.</p>' : '';
    frame('Nova partida', `<section class="panel wizard-panel"><div class="eyebrow">Pas 2</div><h2>Quina música sona?</h2><div class="playlist-tools"><input type="search" id="playlist-search" placeholder="Cerca una playlist..." value="${esc(wizard.search)}" autocomplete="off" />${range ? `<label class="wizard-check playlist-filter"><input type="checkbox" id="playlist-filter" ${wizard.filterLimits ? 'checked' : ''} /><span>Filtre ${range.min}–${range.max}</span></label>` : ''}</div><p class="form-hint" id="playlist-range">${esc(notice() + sampleNote())}</p>${customNotice}<div class="setup-playlist-list" id="setup-playlists">${list}</div>${`<h2 class="wizard-subtitle">Mostrar la playlist</h2><div class="wizard-fields wizard-fields-single"><label class="wizard-check"><input type="checkbox" id="pd-show" ${wizard.playlistDisplay.show ? 'checked' : ''} /><span>Mostrar playlist</span></label><label class="wizard-check"><input type="checkbox" id="pd-only" ${wizard.playlistDisplay.onlyDiscovered ? 'checked' : ''} ${wizard.playlistDisplay.show ? '' : 'disabled'} /><span>Mostrar només cançons ja descobertes</span></label><small class="wizard-hint">${isDiscovery() ? 'Si es mostra, la pantalla de TV té un QR amb la llista de cançons.' : 'Si es mostra, els jugadors poden veure la llista de cançons des del cartró amb un botó a dalt a la dreta.'}</small></div>`}<p class="form-hint wizard-error" id="wizard-status" role="alert"></p><div class="wizard-actions"><button class="button secondary" id="wizard-back" type="button">Enrere</button><button class="button primary" id="wizard-create" type="button" ${wizard.playlist ? '' : 'disabled'}>${isDiscovery() ? 'Crea la partida' : 'Crea la sala'}</button></div></section>`);
    document.querySelector('#wizard-back').addEventListener('click', () => { wizard.step = 1; renderStep1(); });
    const pdShow = document.querySelector('#pd-show'); const pdOnly = document.querySelector('#pd-only');
    pdShow?.addEventListener('change', () => { wizard.playlistDisplay.show = pdShow.checked; if (!pdShow.checked) { wizard.playlistDisplay.onlyDiscovered = false; pdOnly.checked = false; } pdOnly.disabled = !pdShow.checked; });
    pdOnly?.addEventListener('change', () => { wizard.playlistDisplay.onlyDiscovered = pdShow.checked && pdOnly.checked; });
    const bindPlaylists = () => document.querySelectorAll('.setup-playlist:not([disabled])').forEach(button => button.addEventListener('click', () => { wizard.playlist = playlists.find(item => item.id === button.dataset.playlist) || null; document.querySelectorAll('.setup-playlist').forEach(item => item.classList.toggle('selected', item === button)); document.querySelector('#wizard-create').disabled = !wizard.playlist; document.querySelector('#wizard-status').textContent = ''; document.querySelector('#playlist-range').textContent = notice() + sampleNote(); }));
    const refreshList = () => { document.querySelector('#setup-playlists').innerHTML = listHtml(); document.querySelector('#playlist-range').textContent = notice() + sampleNote(); bindPlaylists(); };
    document.querySelector('#playlist-search').addEventListener('input', event => { wizard.search = event.target.value; refreshList(); });
    document.querySelector('#playlist-filter')?.addEventListener('change', event => { wizard.filterLimits = event.target.checked; refreshList(); });
    bindPlaylists();
    document.querySelector('#wizard-create').addEventListener('click', async () => {
      if (!wizard.playlist || creating) return;
      creating = true; const button = document.querySelector('#wizard-create'); const status = document.querySelector('#wizard-status');
      button.disabled = true; status.textContent = '';
      showLoading(isDiscovery() ? 'Creant la partida...' : 'Creant la sala...');
      try {
        const selected = wizard.playlist;
        const game = await api('/api/games', json({ gameType: wizard.gameType, config: { ...(isDiscovery() ? { songLimitEnabled: wizard.config.songLimitEnabled, songLimit: parse(wizard.config.songLimit) } : numericConfig()), lyrics: wizard.config.lyricsOn ? wizard.config.lyrics : 'off' }, playlistDisplay: wizard.playlistDisplay, playlistId: selected.id, playlistName: selected.name, playlistDescription: selected.description, spotifyUrl: selected.spotifyUrl, songCount: selected.songCount, players: [], cardFields: ['number', 'title', 'artist'] }));
        if (isDiscovery()) { location.href = adminUrl(`?admin=${encodeURIComponent(game.id)}`); return; }
        wizard.game = game; wizard.gameId = game.id; wizard.step = 3;
        history.replaceState(null, '', adminUrl(`?setup=${encodeURIComponent(game.id)}`));
        renderStep3();
      } catch (error) { status.textContent = error.message; button.disabled = false; } finally { creating = false; hideLoading(); }
    });
  };

  // Descàrrega de lletres per lots amb comptador; no bloqueja mai l'inici de la partida.
  let lyricsRun = 0;
  const prefetchLyrics = async (id, mode) => {
    const box = document.querySelector('#lyrics-progress'); const run = ++lyricsRun;
    if (!box || mode === 'off') return;
    box.hidden = false; box.innerHTML = '<div class="lyrics-progress-head"><span>Lletres: preparant…</span></div>';
    let timedBatches = 0; let timedMs = 0; let timedSongs = 0;
    const paint = p => {
      const percent = p.total ? Math.round(p.done * 100 / p.total) : 0;
      const finished = p.done >= p.total;
      if (p.fetched > 0) { timedBatches++; timedMs += p.tookMs; timedSongs += p.fetched; }
      const seconds = !finished && timedBatches >= 2 && timedSongs ? Math.max(1, Math.ceil(timedMs / timedSongs * p.pending / 1000)) : 0;
      const notes = [seconds ? `Falten ~${seconds} s` : '', p.missing ? `${p.missing} sense lletra` : ''].filter(Boolean).join(' · ');
      box.innerHTML = `<div class="lyrics-progress-head"><span>${finished ? 'Lletres llestes' : 'Lletres'}</span><b>${p.done}/${p.total}</b></div><div class="lyrics-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${p.total}" aria-valuenow="${p.done}"><i style="width:${percent}%"></i></div>${notes ? `<small>${esc(notes)}</small>` : ''}`;
    };
    // Espera amb compte enrere visible; es talla si arriba una precàrrega nova o es canvia de pantalla.
    const waitWithCountdown = async ms => {
      const until = Date.now() + ms;
      while (run === lyricsRun && document.querySelector('#lyrics-progress') === box && Date.now() < until) {
        const head = box.querySelector('.lyrics-progress-head span');
        if (head) head.textContent = `Lletres en pausa (LRCLIB) · ${Math.max(1, Math.ceil((until - Date.now()) / 1000))} s`;
        await new Promise(resolve => setTimeout(resolve, Math.min(1000, Math.max(50, until - Date.now()))));
      }
    };
    try {
      await runLyricsPrefetch({
        fetchBatch: offset => api(`/api/games/${id}/lyrics/prefetch`, json({ offset })),
        onProgress: (progress, { empty } = {}) => { if (empty) box.hidden = true; else paint(progress); },
        onPause: () => {},
        wait: waitWithCountdown,
        isCurrent: () => run === lyricsRun && document.querySelector('#lyrics-progress') === box
      });
    } catch (error) { if (run === lyricsRun) box.innerHTML = `<div class="lyrics-progress-head"><span>Lletres no disponibles</span></div><small>${esc(error.message)}. Pots començar igualment.</small>`; }
  };

  const renderStep3 = () => {
    const id = wizard.gameId;
    frame(`Sala ${id} preparada`, `<section class="setup-layout"><section class="panel setup-playlists"><div class="setup-playlist-header"><div><div class="eyebrow">Pas 3</div><h2>Tot a punt</h2></div><button class="button primary setup-start" id="start-game" type="button">Inici Partida</button></div><div class="room-code-card"><span>Codi de sala</span><strong>${esc(id)}</strong></div><p class="wizard-recap" id="wizard-recap"></p><div class="lyrics-progress" id="lyrics-progress" role="status" hidden></div><p class="form-hint" id="setup-status"></p></section><aside class="panel setup-participants"><div class="eyebrow">Sala en directe</div><h2>Jugadors connectats</h2><div id="setup-players"><span class="empty">Encara no s’ha connectat ningú.</span></div></aside></section>`);
    const render = data => {
      if (data.status === 'playing') {
        if (poll.timer) clearInterval(poll.timer);
        location.replace(adminUrl(`?admin=${encodeURIComponent(id)}`));
        return;
      }
      wizard.game = data;
      const recap = document.querySelector('#wizard-recap'); const config = data.config || {};
      if (recap) recap.textContent = data.gameType === 'hitster-bso' ? `Hitster BSO · ${config.difficulty === 'expert' ? 'Expert' : 'Basic'} · ${config.songSeconds} segons · Catàleg Hitster` : data.gameType === 'hitster-music' ? `Hitster musical · ${config.difficulty === 'expert' ? 'Expert' : 'Basic'} · ${config.songSeconds} segons · ${data.playlist?.name || 'Bloc musical'}` : data.gameType === 'hitster-custom' ? `Hitster Custom · ${config.difficulty === 'expert' ? 'Expert' : 'Basic'} · ${config.songSeconds} segons · ${data.playlist?.name || 'Playlist de Spotify'}` : `Bingo · ${config.rows}×${config.columns} · ${config.numbersPerRow} cançons per fila · ${data.playlist?.name || 'Playlist de Spotify'} · lletra: ${(lyricsModes.find(([value]) => value === config.lyrics) || lyricsModes[0])[1].toLowerCase()}`;
      const players = document.querySelector('#setup-players');
      if (players) players.innerHTML = data.players.length ? data.players.map(player => `<div class="setup-player"><i></i><span>${esc(player.name)}</span></div>`).join('') : '<span class="empty">Encara no s’ha connectat ningú.</span>';
      const startButton = document.querySelector('#start-game'); const connected = data.players.filter(player => player.connected).length;
      if (startButton && !starting) { startButton.disabled = connected === 0; startButton.textContent = connected ? `Inici Partida · ${connected} ${connected === 1 ? 'jugador' : 'jugadors'}` : 'Inici Partida'; }
      const hint = document.querySelector('#setup-status');
      if (hint && !starting) { if (connected === 0) hint.textContent = 'Cal almenys un jugador connectat per començar.'; else if (hint.textContent === 'Cal almenys un jugador connectat per començar.') hint.textContent = ''; }
    };
    render(wizard.game);
    if (!['hitster-bso', 'hitster-music', 'hitster-custom'].includes(wizard.game?.gameType)) prefetchLyrics(id, wizard.game?.config?.lyrics);
    document.querySelector('#launch-tv')?.addEventListener('click', event => launchLinkedTv(id, event.currentTarget));
    document.querySelector('#pair-tv')?.addEventListener('click', () => pairTvDialog(id));
    document.querySelector('#start-game').addEventListener('click', async () => {
      const button = document.querySelector('#start-game'); const status = document.querySelector('#setup-status');
      starting = true; button.disabled = true; button.textContent = 'Iniciant...'; status.textContent = 'Preparant els cartrons...';
      try { await api(`/api/games/${id}/start`, json({})); location.href = adminUrl(`?admin=${encodeURIComponent(id)}`); }
      catch (error) { starting = false; render(wizard.game); status.textContent = error.message; }
    });
    if (poll.timer) clearInterval(poll.timer);
    poll.timer = setInterval(async () => { try { render(await api(`/api/games/${id}`)); } catch {} }, 500);
  };

  if (wizard.step === 3) renderStep3(); else renderStep1();
}
