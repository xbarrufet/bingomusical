// Control de la partida de Hitster.
import { api, json } from '/js/core/api.js';
import { adminUrl, app, isAdminPc } from '/js/core/env.js';
import { esc, hitsterCreditsHtml, hitsterPlayerState, hitsterStateBadge, hitsterKindLabel } from '/js/core/format.js';
import { poll, state } from '/js/core/state.js';
import { deviceSelectorHtml, mountDeviceSelector } from '/js/device-selector.js';
import { adminConsoleDashboard, adminConsoleFrame, mountAdminConsoleNext, mountAdminConsoleReveal, setAdminConsoleReveal, mountAdminConsolePause, mountAdminConsoleTvControls, renderAdminConsoleSong, setAdminConsoleNextDisabled, setAdminConsolePause } from '/js/admin/console.js';

export async function hitsterAdminView(id, first) {
  const custom = first.gameType === 'hitster-custom';
  const gameTitle = custom ? 'Hitster · Hits' : 'Hitster · BSO';
  document.title = `${gameTitle} · Administració`;
  state.game = first;
  let reviewEditing = false;
  const reviewHtml = '<div id="hitster-custom-review" class="hitster-custom-review-row"></div>';
  const answersHtml = '<div id="hitster-answers" class="hitster-answers"><span class="empty">Encara no hi ha cap ronda.</span></div>';
  const specificHtml = `<div class="hitster-round-details"><div class="hitster-question-line"><div id="hitster-color" class="hitster-color-badge">Hitster</div><h3 id="hitster-question" aria-live="polite">Prem «Següent» per començar.</h3><div id="hitster-countdown" class="hitster-countdown" aria-live="off"></div></div><div id="hitster-credits" class="hitster-credits"></div>${reviewHtml}${answersHtml}</div>`;
  const asideHtml = '<aside class="panel admin-participants" hidden><div class="eyebrow">Sala en directe</div><h2>Participants</h2><div id="admin-players" class="participant-list"></div></aside>';
  app.innerHTML = adminConsoleFrame({ id, gameTitle, infoHtml: `<p class="game-playlist">Catàleg Hitster · Basic · ${esc(first.config?.songSeconds || 25)} segons</p>`, deviceHtml: deviceSelectorHtml(), bodyHtml: adminConsoleDashboard({ specificHtml, asideHtml, mainClass: 'hitster-admin-main', reveal: true }), adminPc: isAdminPc, pageClass: 'hitster-admin', gameState: first.status });
  const render = data => {
    window.deviceSelectorUpdate?.(data);
    state.game = data;
    const round = data.hitster?.round;
    const prepare = data.hitster?.round?.prepare || data.hitster?.prepare;
    const preparing = prepare?.status === 'preparing';
    const prepareFailed = prepare?.status === 'failed';
    const visibleRound = preparing || prepareFailed ? null : round;
    const color = document.querySelector('#hitster-color'); const question = document.querySelector('#hitster-question'); const answers = document.querySelector('#hitster-answers');
    color.textContent = visibleRound ? ({ green: 'Verd', pink: 'Rosa', purple: 'Morat', yellow: 'Groc', blue: 'Blau' }[visibleRound.color] || visibleRound.color) : 'Preparats?'; color.className = `hitster-color-badge ${visibleRound?.color || ''}`;
    question.textContent = preparing ? 'Preparant la cançó...' : prepareFailed ? (prepare.message || 'No hi ha cap cançó vàlida.') : visibleRound?.question?.text || 'Prem «Nova pregunta» per començar.';
    const track = visibleRound?.soundtrack || visibleRound?.solution || null; renderAdminConsoleSong({ title: track?.trackTitle || track?.title, artist: [hitsterKindLabel(visibleRound?.solution), track?.artistName || track?.artist].filter(Boolean).join(' · '), year: track?.releaseYear || track?.year, image: visibleRound?.cover || visibleRound?.image, number: visibleRound?.number });
    const remaining = visibleRound ? Math.max(0, Math.ceil((visibleRound.deadlineAt - (visibleRound.timerPausedAt || Date.now())) / 1000)) : 0; document.querySelector('#hitster-countdown').textContent = visibleRound?.status === 'answering' ? `${remaining} s${data.paused ? ' · Pausat' : ''}` : visibleRound ? 'Cançó revelada' : '';
    const credits = document.querySelector('#hitster-credits'); if (credits) credits.innerHTML = visibleRound && visibleRound.status !== 'answering' && !custom ? hitsterCreditsHtml(visibleRound.solution) : '';
    setAdminConsoleReveal({ revealed: Boolean(visibleRound) && visibleRound.status !== 'answering', disabled: data.status === 'finished' || visibleRound?.status !== 'answering' });
    setAdminConsolePause({ paused: data.paused, disabled: data.status === 'finished' || !visibleRound });
    const reviewBox = document.querySelector('#hitster-custom-review');
    const review = visibleRound?.review;
    if (custom && reviewBox && (!reviewEditing || !reviewBox.querySelector('form'))) {
      const sourceError = review?.sourceStatus === 'spotify-fallback';
      reviewBox.innerHTML = review && !review.confirmed ? `<div class="hitster-review ${sourceError ? 'has-source-error' : ''}">${sourceError ? '<div class="hitster-review-alert"><span class="hitster-review-dot" aria-hidden="true"></span>MusicBrainz no disponible · dades de Spotify</div>' : ''}<span class="hitster-review-status">Dades pendents de revisar</span><div class="hitster-review-actions"><button class="button secondary small-button" data-custom-review-edit type="button">Editar dades</button><button class="button primary small-button" data-custom-review-confirm type="button">Dades OK</button></div></div>` : '';
    }
    const pending = (visibleRound?.answers || []).some(answer => (answer.validationStatus || answer.status) === 'pending');
    setAdminConsoleNextDisabled(Boolean(visibleRound?.status === 'answering') || data.status === 'finished' || preparing);
    answers.innerHTML = visibleRound ? ((visibleRound.answers || []).length ? visibleRound.answers.map(answer => { const status = answer.validationStatus || answer.status; const pending = status === 'pending'; const ok = (answer.validatedCorrect ?? answer.correct) === true; const rowState = hitsterPlayerState(visibleRound, answer); const validationControls = visibleRound.status !== 'answering' ? hitsterStateBadge(rowState, answer.playerId) : ''; return `<div class="hitster-answer-row ${ok ? 'is-valid' : ''} ${pending ? 'is-pending' : ''}"><strong>${esc(answer.playerName)}</strong><span>${esc(String(answer.value))}</span><small>Auto: ${answer.automaticCorrect === null ? 'manual' : answer.automaticCorrect ? 'OK' : 'KO'}</small><b class="answer-${esc(status)}">${esc(status)}</b>${validationControls}</div>`; }).join('') : '<span class="empty">Encara no ha contestat ningú.</span>') : `<span class="empty">${preparing ? 'Preparant la cançó...' : prepareFailed ? esc(prepare.message || 'No hi ha cap cançó vàlida.') : 'Encara no hi ha cap ronda.'}</span>`;
    document.querySelector('#admin-players').innerHTML = data.players.map(player => { const answerItem = visibleRound?.answers?.find(item => item.playerId === player.id) || null; const answered = Boolean(visibleRound?.answeredPlayerIds?.includes(player.id)); const playerState = hitsterPlayerState(visibleRound, answerItem || (answered ? { playerId: player.id } : null)); return `<div class="admin-player state-${playerState} ${player.connected ? 'is-connected' : ''}">${hitsterStateBadge(playerState, answerItem && visibleRound?.status !== 'answering' ? player.id : null)}<span class="player-dot ${player.connected ? 'connected' : ''}"></span><strong>${esc(player.name)}</strong></div>`; }).join('');
  };
  render(first);
  mountDeviceSelector(id, first);
  const finishButton = document.querySelector('#finish-game');
  const markFinished = () => { if (poll.timer) clearInterval(poll.timer); document.querySelector('.admin-page')?.setAttribute('data-game-state', 'finished'); const title = document.querySelector('.admin-head h1'); if (title) title.textContent = 'Partida finalitzada'; finishButton.dataset.finished = 'true'; finishButton.className = 'button primary admin-next-game'; finishButton.textContent = 'Nova partida'; finishButton.disabled = false; };
  if (first.status === 'finished') markFinished();
  let adminMutationInFlight = false;
  let adminPollInFlight = false;
  let adminViewRevision = 0;
  const refreshAdmin = async () => {
    if (adminMutationInFlight || adminPollInFlight) return;
    adminPollInFlight = true;
    const revision = ++adminViewRevision;
    try {
      const next = await api(`/api/games/${id}`);
      if (revision === adminViewRevision) { render(next); if (next.status === 'finished') markFinished(); }
    } catch {}
    finally { adminPollInFlight = false; }
  };
  const runAdminMutation = async request => {
    adminMutationInFlight = true;
    const revision = ++adminViewRevision;
    try {
      const next = await request();
      if (revision === adminViewRevision) render(next);
    } finally {
      adminMutationInFlight = false;
      refreshAdmin();
    }
  };
  const onToggleClick = async event => {
    const validation = event.target.closest('[data-toggle-player]');
    if (validation) {
      validation.disabled = true;
      try { await runAdminMutation(() => api(`/api/games/${id}/hitster/resolve`, json({ playerId: validation.dataset.togglePlayer, correct: validation.dataset.toggleCorrect === 'true' }))); }
      catch (error) { validation.disabled = false; alert(error.message); }
      return;
    }
  };
  document.querySelector('#hitster-answers').addEventListener('click', onToggleClick);
  document.querySelector('#admin-players').addEventListener('click', onToggleClick);
  document.querySelector('#hitster-custom-review')?.addEventListener('click', async event => {
    const box = document.querySelector('#hitster-custom-review');
    const review = state.game?.hitster?.round?.review;
    if (!review) return;
    if (event.target.closest('[data-custom-review-edit]')) {
      reviewEditing = true;
      box.innerHTML = `<form class="hitster-review-form"><div class="hitster-review-artist"><span class="hitster-review-label">Intèrpret</span><span class="hitster-review-choice"><label><input type="radio" name="custom-artist-type" value="artista" ${review.artistType !== 'grupo' ? 'checked' : ''}> Solista</label><label><input type="radio" name="custom-artist-type" value="grupo" ${review.artistType === 'grupo' ? 'checked' : ''}> Grup</label></span></div><label>Cantant o grup <input name="custom-group" type="text" value="${esc(review.artistName || '')}" /></label><label>Any <input name="custom-year" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" value="${esc(String(review.releaseYear || ''))}" /></label><div class="hitster-review-actions"><button class="button primary small-button" data-custom-review-save type="button">Salvar</button><button class="button secondary small-button" data-custom-review-cancel type="button">Cancel·lar</button></div><p class="form-hint" data-custom-review-error></p></form>`;
      return;
    }
    if (event.target.closest('[data-custom-review-cancel]')) { reviewEditing = false; render(state.game); return; }
    if (event.target.closest('[data-custom-review-save]')) {
      const save = event.target.closest('[data-custom-review-save]');
      const type = box.querySelector('input[name="custom-artist-type"]:checked')?.value;
      const group = box.querySelector('input[name="custom-group"]')?.value || '';
      const year = box.querySelector('input[name="custom-year"]')?.value || '';
      const errorBox = box.querySelector('[data-custom-review-error]');
      if (!/^\d{4}$/.test(year) || (type === 'grupo' && !group.trim())) { errorBox.textContent = 'Indica un grup i un any de quatre dígits.'; return; }
      save.disabled = true;
      try { await runAdminMutation(() => api(`/api/games/${id}/hitster/data/edit`, json({ spotifyId: review.spotifyId, trackTitle: review.trackTitle, artistType: type, artistName: group || review.artistName, releaseYear: year }))); reviewEditing = false; }
      catch (error) { save.disabled = false; errorBox.textContent = error.message; }
      return;
    }
    if (event.target.closest('[data-custom-review-confirm]')) {
      const confirmButton = event.target.closest('[data-custom-review-confirm]'); confirmButton.disabled = true;
      try { await runAdminMutation(() => api(`/api/games/${id}/hitster/data/confirm`, json({}))); }
      catch (error) { confirmButton.disabled = false; alert(error.message); }
    }
  });
  mountAdminConsoleTvControls(id);
  mountAdminConsolePause(async button => {
    button.disabled = true;
    try { await runAdminMutation(() => api(`/api/games/${id}/${state.game?.paused ? 'resume' : 'pause'}`, { method: 'POST' })); }
    catch (error) { button.disabled = false; alert(error.message); }
  });
  mountAdminConsoleReveal(async button => { button.disabled = true; try { await runAdminMutation(() => api(`/api/games/${id}/hitster/reveal`, { method: 'POST' })); } catch (error) { button.disabled = false; alert(error.message); } });
  mountAdminConsoleNext(async button => { button.disabled = true; try { await runAdminMutation(() => api(`/api/games/${id}/hitster/round`, { method: 'POST' })); } catch (error) { button.disabled = false; alert(error.message); } });
  finishButton.addEventListener('click', async () => {
    if (finishButton.dataset.finished === 'true') { location.href = adminUrl('?new=1'); return; }
    if (!confirm('Vols finalitzar la partida? Jugadors i pantalla de TV en seran fora i no es podrà recuperar.')) return;
    finishButton.disabled = true;
    try { await api(`/api/games/${id}/close`, { method: 'POST' }); render(await api(`/api/games/${id}`)); markFinished(); }
    catch (error) { finishButton.disabled = false; alert(error.message); }
  });
  if (first.status !== 'finished') poll.timer = setInterval(refreshAdmin, 1000);
}
