// Pantalla de Hitster: pregunta, compte enrere, jugadors i validació.
import { api, json } from '/js/core/api.js';
import { loadScript, renderFinished } from '/js/core/dom.js';
import { app } from '/js/core/env.js';
import { esc, hitsterInfoHtml, hitsterPlayerState, hitsterStateBadge, hitsterSolutionHtml } from '/js/core/format.js';
import { poll } from '/js/core/state.js';

export async function hitsterScreenView(id, tv = null) {
  document.title = 'Hitster BSO · TV';
  let validationBusy = false;
  let pauseBusy = false;
  let reviewEditing = false;
  let currentData = null;
  let joinUrl = '';
  let joinQr = '';
  let joinQrReady = false;
  const canValidate = Boolean(tv);
  const headers = tv ? { 'X-TV-Session': tv.sessionId, 'X-TV-Secret': tv.secret, 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' };
  const command = async (path, body = null) => api(`/api/games/${id}/${path}`, body === null ? { method: 'POST', headers } : { ...json(body), headers: { ...json(body).headers, ...headers } });
  const prepareJoinQr = async () => {
    try {
      const network = await api('/api/network');
      const isLocalhost = ['localhost', '127.0.0.1', '::1'].includes(location.hostname);
      const joinBase = isLocalhost ? network.origin : location.origin;
      joinUrl = `${joinBase}/player?room=${encodeURIComponent(id)}`;
      await loadScript('/vendor/qrcode.js');
      const qr = qrcode(0, 'M'); qr.addData(joinUrl); qr.make();
      joinQr = qr.createSvgTag({ cellSize: 8, margin: 2, scalable: true, alt: 'QR per unir-se a la partida' });
      joinQrReady = true;
    } catch {
      if (!joinUrl) joinUrl = `${location.origin}/player?room=${encodeURIComponent(id)}`;
    }
  };
  // Redueix la font de títol, intèrpret i any si el text no hi cap a la pantalla (TV).
  const fitSolution = () => {
    const reveal = document.querySelector('.screen-reveal:not(.hitster-revealed-top)'); const box = document.querySelector('.hitster-tv-solution');
    if (!reveal || !box) return;
    const items = [...box.querySelectorAll('.hitster-tv-song, .hitster-tv-artist, .hitster-tv-year')];
    const shrink = el => { el.style.fontSize = `${parseFloat(getComputedStyle(el).fontSize) * 0.92}px`; };
    items.forEach(el => { el.style.fontSize = ''; });
    items.forEach(el => { for (let i = 0; i < 30 && el.scrollWidth > el.clientWidth + 1; i++) shrink(el); });
    for (let i = 0; i < 30 && reveal.scrollHeight > reveal.clientHeight + 1; i++) items.forEach(shrink);
  };
  window.addEventListener('resize', fitSolution);
  const paint = data => { if (data.status === 'finished') return renderFinished('screen'); const round = data.hitster?.round; const prepare = round?.prepare || data.hitster?.prepare; const preparing = prepare?.status === 'preparing'; const prepareFailed = prepare?.status === 'failed'; const visibleRound = preparing || prepareFailed ? null : round; const reveal = document.querySelector('.screen-reveal:not(.hitster-revealed-top)'); const labels = { green: 'Verd', pink: 'Rosa', purple: 'Morat', yellow: 'Groc', blue: 'Blau' }; const answered = new Set(visibleRound?.answeredPlayerIds || []); document.querySelector('#hitster-tv-color').textContent = visibleRound ? labels[visibleRound.color] : 'Hitster'; if (reveal) reveal.className = `screen-reveal hitster-question-panel ${visibleRound?.color || ''}`; document.querySelector('#hitster-tv-question').textContent = preparing ? 'Preparant la cançó...' : prepareFailed ? (prepare.message || 'No hi ha cap cançó vàlida.') : visibleRound?.question?.text || 'Esperant la següent pregunta…'; const timerNow = visibleRound?.timerPausedAt || Date.now(); document.querySelector('#hitster-tv-countdown').textContent = visibleRound?.status === 'answering' ? `${Math.max(0, Math.ceil((visibleRound.deadlineAt - timerNow) / 1000))} s${data.paused ? ' · Pausat' : ''}` : visibleRound ? 'Respostes revelades' : ''; document.querySelector('#hitster-tv-join').innerHTML = data.status === 'lobby' && joinUrl ? `<div class="screen-qr-head"><div class="eyebrow">Uneix-te a la partida</div>${joinQr ? `<div class="screen-qr-code">${joinQr}</div>` : ''}<strong>Escaneja per triar el teu nom</strong><div class="join-url">${esc(joinUrl)}</div><div class="screen-room-code">Codi de sala <b>${esc(id)}</b></div></div>` : ''; const playersBox = document.querySelector('#hitster-tv-players'); playersBox.classList.toggle('is-two-columns', data.players.length > 5); playersBox.innerHTML = data.players.map(player => { const answer = visibleRound?.answers?.find(item => item.playerId === player.id); const hasAnswer = Boolean(answer); const status = hasAnswer ? (answer.validationStatus || answer.status) : 'incorrect'; const pending = hasAnswer && status === 'pending'; const ledger = data.hitster?.correctColors?.[player.id] || []; const colors = ['green', 'pink', 'purple', 'yellow', 'blue'].map(color => `<span class="screen-color-count ${color} ${ledger.includes(color) ? 'is-correct' : ''}">${labels[color]} ${ledger.includes(color) ? '1' : '0'}</span>`).join(''); const toggleId = canValidate && answer && visibleRound?.status !== 'answering' ? player.id : null; const playerState = hitsterPlayerState(visibleRound, answer || (answered.has(player.id) ? { playerId: player.id } : null)); return `<div class="screen-player state-${playerState} ${answered.has(player.id) ? 'is-answered' : ''} ${ledger.includes(visibleRound?.color) ? 'is-valid' : ''} ${pending ? 'is-pending' : ''}"><div class="screen-player-head">${hitsterStateBadge(playerState, toggleId)}<span class="player-dot ${player.connected ? 'connected' : ''}></span><span class="screen-player-name">${esc(player.name || answer?.playerName || 'Jugador')}</span></div><div class="screen-player-response"><span class="screen-answer">${answer ? (visibleRound.status === 'answering' ? 'Ha contestat' : esc(String(answer.value))) : visibleRound?.status === 'answering' || !visibleRound ? 'Pendent' : 'Incorrecta'}</span>${visibleRound && visibleRound.status !== 'answering' && answer ? `<small class="screen-answer-status answer-${esc(status)}">${esc(status)}</small>` : ''}</div><span class="screen-colors">${colors}</span></div>`; }).join(''); const solutionData = visibleRound?.solution; const isRevealed = Boolean(solutionData) && visibleRound.status !== 'answering'; const isMusic = Boolean(solutionData?.trackTitle || solutionData?.artistName);
  const top = document.querySelector('#hitster-tv-top'); const info = document.querySelector('#hitster-tv-info');
  if (reveal) reveal.hidden = isRevealed;
  if (top) { top.hidden = !isRevealed; top.className = `screen-reveal revealed hitster-revealed-top ${visibleRound?.color || ''}`; top.innerHTML = isRevealed ? `${visibleRound.cover ? `<img src="${esc(visibleRound.cover)}" alt="Portada de la cançó" />` : ''}<div class="screen-song-text"><b>${esc(isMusic ? solutionData.trackTitle : solutionData.songTitle || '')}</b><strong>${esc(isMusic ? solutionData.artistName : solutionData.songArtist || '')}</strong>${solutionData.releaseYear ? `<small class="screen-song-year">${esc(solutionData.releaseYear)}</small>` : ''}</div>` : ''; }
  if (info) { info.hidden = !isRevealed; info.innerHTML = isRevealed ? hitsterInfoHtml(solutionData) : ''; }
  const solution = document.querySelector('#hitster-tv-solution'); solution.innerHTML = false ? (visibleRound.solution.trackTitle || visibleRound.solution.artistName ? `<span class="hitster-tv-solution ${visibleRound.cover ? 'has-cover' : ''}">${visibleRound.cover ? `<img class="hitster-tv-cover" src="${esc(visibleRound.cover)}" alt="Portada de la cançó">` : ''}<span class="hitster-tv-text"><span class="hitster-tv-song">${esc(visibleRound.solution.trackTitle || '')}</span><span class="hitster-tv-artist">${esc(visibleRound.solution.artistName || '')}</span><span class="hitster-tv-year">${esc(visibleRound.solution.releaseYear || '')}</span></span></span>` : hitsterSolutionHtml(visibleRound.solution)) : prepareFailed ? esc(prepare.message || 'No s’ha pogut preparar la cançó.') : ''; fitSolution(); const next = document.querySelector('#hitster-tv-next'); if (next) { next.disabled = Boolean(visibleRound?.status === 'answering') || data.status === 'finished' || preparing; next.textContent = data.status === 'finished' ? 'Partida finalitzada' : preparing ? 'Preparant...' : visibleRound && visibleRound.status !== 'answering' ? 'Continua' : 'Nova pregunta'; } const pauseButton = document.querySelector('#hitster-tv-pause'); if (pauseButton) { pauseButton.hidden = data.status === 'lobby'; pauseButton.disabled = pauseBusy || !visibleRound; pauseButton.textContent = data.paused ? 'Play' : 'Pausa'; } };
  const paintReview = data => {
    if (!tv) return;
    const startButton = document.querySelector('#hitster-tv-start');
    const nextButton = document.querySelector('#hitster-tv-next');
    const connected = (data.players || []).filter(player => player.connected).length;
    if (startButton) {
      startButton.hidden = data.status !== 'lobby';
      startButton.disabled = data.status !== 'lobby' || connected === 0;
      startButton.textContent = connected ? `Comença la partida · ${connected} ${connected === 1 ? 'jugador' : 'jugadors'}` : 'Esperant jugadors';
      startButton.title = connected ? '' : 'Cal almenys un jugador connectat per començar';
    }
    const revealButton = document.querySelector('#hitster-tv-reveal');
    const roundStatus = data.hitster?.round?.status;
    if (revealButton) { revealButton.hidden = data.status === 'lobby'; revealButton.disabled = roundStatus !== 'answering'; }
    if (nextButton) { nextButton.hidden = data.status === 'lobby'; nextButton.disabled = roundStatus === 'answering'; }
    const box = document.querySelector('#hitster-tv-review');
    const review = data.hitster?.round?.review;
    if (box && (!review || data.hitster?.round?.status === 'answering')) { box.innerHTML = ''; return; }
    if (!box || (reviewEditing && box.querySelector('form'))) return;
    const sourceError = review.sourceStatus === 'spotify-fallback';
    box.innerHTML = `<div class="hitster-review ${review.confirmed ? 'is-confirmed' : ''} ${sourceError ? 'has-source-error' : ''}">${sourceError ? '<div class="hitster-review-alert"><span class="hitster-review-dot" aria-hidden="true"></span>MusicBrainz no disponible · dades de Spotify</div>' : ''}<div>${review.confirmed ? 'Dades confirmades ✓' : 'Dades pendents de revisar'}</div><div class="hitster-review-actions"><button class="button secondary small-button" data-tv-review-edit type="button">Editar dades</button>${review.confirmed ? '' : '<button class="button primary small-button" data-tv-review-confirm type="button">Dades OK</button>'}</div></div>`;
  };
  app.innerHTML = `<main class="screen-page hitster-screen-page"><section class="screen-layout"><div class="screen-status"><div class="screen-reveal revealed hitster-revealed-top" id="hitster-tv-top" hidden></div><div class="screen-reveal"><span id="hitster-tv-color">Hitster BSO</span><b id="hitster-tv-question">Esperant la següent pregunta…</b><strong id="hitster-tv-countdown"></strong><small id="hitster-tv-solution"></small></div><div id="hitster-tv-review"></div><div class="hitster-tv-info" id="hitster-tv-info" hidden></div></div><div class="screen-qr"><div id="hitster-tv-join"></div><div class="screen-players-zone"><div class="eyebrow">Jugadors connectats</div><div class="screen-players" id="hitster-tv-players"></div></div>${tv ? '<div class="screen-controls"><button class="button primary" id="hitster-tv-start">Comença la partida</button><button class="button secondary" id="hitster-tv-pause" hidden>Pausa</button><button class="button primary" id="hitster-tv-reveal" hidden>Revela</button><button class="button primary" id="hitster-tv-next" hidden>Nova pregunta</button></div>' : ''}</div></section></main>`;
  document.querySelector('#hitster-tv-players').addEventListener('click', async event => { const control = event.target.closest('[data-toggle-player]'); if (!control) return; validationBusy = true; control.disabled = true; try { paint(await command('hitster/resolve', { playerId: control.dataset.togglePlayer, correct: control.dataset.toggleCorrect === 'true' })); } catch (error) { control.disabled = false; alert(error.message); } finally { validationBusy = false; } });
  document.querySelector('#hitster-tv-review')?.addEventListener('click', async event => {
    const box = document.querySelector('#hitster-tv-review'); const review = currentData?.hitster?.round?.review;
    if (!review) return;
    if (event.target.closest('[data-tv-review-edit]')) {
      reviewEditing = true;
      box.innerHTML = `<form class="hitster-review-form"><div class="hitster-review-artist"><span class="hitster-review-label">Intèrpret</span><span class="hitster-review-choice"><label><input type="radio" name="tv-artist-type" value="artista" ${review.artistType !== 'grupo' ? 'checked' : ''}> Solista</label><label><input type="radio" name="tv-artist-type" value="grupo" ${review.artistType === 'grupo' ? 'checked' : ''}> Grup</label></span></div><label>Cantant o grup <input name="tv-group" type="text" value="${esc(review.artistName || '')}" /></label><label>Any <input name="tv-year" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" value="${esc(String(review.releaseYear || ''))}" /></label><button class="button primary" data-tv-review-save type="button">Salvar</button><p class="form-hint" data-tv-review-error></p></form>`;
      return;
    }
    if (event.target.closest('[data-tv-review-save]')) {
      const type = box.querySelector('input[name="tv-artist-type"]:checked')?.value; const group = box.querySelector('input[name="tv-group"]')?.value || ''; const year = box.querySelector('input[name="tv-year"]')?.value || ''; const errorBox = box.querySelector('[data-tv-review-error]');
      if (!/^\d{4}$/.test(year) || (type === 'grupo' && !group.trim())) { errorBox.textContent = 'Indica un grup i un any de quatre dígits.'; return; }
      try { currentData = await command('hitster/data/edit', { spotifyId: review.spotifyId, trackTitle: review.trackTitle, artistType: type, artistName: group || review.artistName, releaseYear: year }); reviewEditing = false; paint(currentData); paintReview(currentData); } catch (error) { errorBox.textContent = error.message; }
      return;
    }
    if (event.target.closest('[data-tv-review-confirm]')) { const button = event.target.closest('[data-tv-review-confirm]'); button.disabled = true; try { currentData = await command('hitster/data/confirm', {}); paint(currentData); paintReview(currentData); } catch (error) { button.disabled = false; alert(error.message); } }
  });
  document.querySelector('#hitster-tv-start')?.addEventListener('click', async event => { event.currentTarget.disabled = true; try { paint(await command('start', {})); } catch (error) { event.currentTarget.disabled = false; alert(error.message); } });
  document.querySelector('#hitster-tv-reveal')?.addEventListener('click', async event => { const button = event.currentTarget; button.disabled = true; try { currentData = await command('hitster/reveal'); paint(currentData); paintReview(currentData); } catch (error) { button.disabled = false; alert(error.message); } });
  document.querySelector('#hitster-tv-next')?.addEventListener('click', async () => { try { paint(await command('hitster/round')); } catch (error) { alert(error.message); } });
  document.querySelector('#hitster-tv-pause')?.addEventListener('click', async event => { if (pauseBusy) return; const button = event.currentTarget; pauseBusy = true; button.disabled = true; try { const data = await command(currentData?.paused ? 'resume' : 'pause'); currentData = data; paint(data); paintReview(data); } catch (error) { alert(error.message); } finally { pauseBusy = false; if (currentData) paint(currentData); } });
  const refresh = async () => { try { const data = await api(`/api/games/${id}?view=screen`, { headers }); currentData = data; if (data.status === 'lobby' && (!joinUrl || !joinQrReady)) await prepareJoinQr(); if (!validationBusy) { paint(data); paintReview(data); } } catch {} }; await refresh(); poll.timer = setInterval(refresh, 1000);
}
