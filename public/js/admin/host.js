// Control de la partida en joc (Bingo/Descobriment) i despatx cap al control de cada joc.
import { hitsterAdminView } from '/js/admin/hitster-admin.js';
import { api, json } from '/js/core/api.js';
import { chooseFinalWinner, liveMessage, renderAdminFinalResults, setButtonFeedback } from '/js/core/dom.js';
import { adminUrl, app, isAdminPc } from '/js/core/env.js';
import { esc, isRoundRevealed } from '/js/core/format.js';
import { poll, state } from '/js/core/state.js';
import { deviceSelectorHtml, mountDeviceSelector } from '/js/device-selector.js';
import { adminConsoleDashboard, adminConsoleFrame, mountAdminConsoleNext, mountAdminConsoleReveal, setAdminConsoleReveal, mountAdminConsolePause, mountAdminConsoleTvControls, renderAdminConsoleSong, setAdminConsoleNextDisabled, setAdminConsolePause } from '/js/admin/console.js';
import { familyOf } from '/js/core/games.js';
import { carreraAdminView } from '/js/admin/carrera.js';

// Control propi de cada família; Bingo i Descobriment es resolen més avall.
const ADMIN_VIEWS = { hitster: hitsterAdminView, carrera: carreraAdminView };

export async function hostView(id) {
  document.title = 'Control · Bingo Musical';
  let game = await api(`/api/games/${id}`); state.game = game;
  const familyView = ADMIN_VIEWS[familyOf(game)];
  if (familyView) return familyView(id, game);
  const noPlayers = game.gameType === 'discovery';
  const gameTitle = noPlayers ? 'Bingo · Sense cartrons' : 'Bingo · Cartró digital';
  const specificHtml = `<div class="admin-song-specific"><p class="song-owners admin-song-owners" ${noPlayers ? 'hidden' : ''}><strong>La tenen al cartró:</strong> <span id="current-owners">—</span></p></div><div class="history"><div class="history-heading"><h3>Cançons que han sonat</h3><span id="draw-count">0</span></div><div class="history-list" id="history-list"><span class="empty">Encara no hi ha cançons.</span></div></div>`;
  const asideHtml = '<aside class="panel admin-participants" hidden><div class="eyebrow">Sala en directe</div><h2>Participants</h2><div class="participant-list" id="admin-players"></div></aside>';
  const bodyHtml = `<p id="admin-feedback" class="live-message" role="status" aria-live="polite"></p>${adminConsoleDashboard({ specificHtml, asideHtml, reveal: true })}`;
  app.innerHTML = adminConsoleFrame({ id, gameTitle, infoHtml: `<p class="game-playlist">Playlist: <strong>${esc(game.playlist.name)}</strong> · ${game.playlist.songCount} cançons</p>`, deviceHtml: deviceSelectorHtml(), bodyHtml, adminPc: isAdminPc, gameState: game.status });
  const render = data => { window.deviceSelectorUpdate?.(data); state.game = data; const finished = data.status === 'finished'; document.querySelector('.admin-page')?.setAttribute('data-game-state', data.paused ? 'paused' : data.status); if (finished) { renderAdminFinalResults(data.finalResults); return; } const last = data.round && { ...data.round.song, image: data.round.song?.cover, playlistNumber: data.round.playlistNumber }; const drawnNumbers = new Set(data.rounds.map(round => String(round.playlistNumber))); const owners = last ? data.players.filter(player => player.card?.cells?.some(cell => !cell.empty && String(cell.number) === String(last.playlistNumber))).map(player => player.name) : []; renderAdminConsoleSong({ title: last?.title, artist: last?.artist, year: last?.year, image: last?.image, number: last?.playlistNumber }); document.querySelector('#current-owners').textContent = owners.length ? owners.join(', ') : (last ? 'Cap participant la té al cartró' : '—'); document.querySelector('#draw-count').textContent = data.rounds.length; document.querySelector('#admin-players').innerHTML = data.players.length ? data.players.map(player => { const marked = player.card?.cells?.filter(cell => !cell.empty && drawnNumbers.has(String(cell.number))).length || 0; return `<div class="admin-player ${player.connected ? 'is-connected' : ''}"><span class="player-dot ${player.connected ? 'connected' : ''}"></span><strong>${esc(player.name)}</strong><span class="marked-count">${marked} marcades</span></div>`; }).join('') : '<span class="empty">Encara no hi ha participants.</span>'; setAdminConsolePause({ paused: data.paused, disabled: finished || !last }); setAdminConsoleNextDisabled(finished || data.rounds.length >= data.maxSongs); setAdminConsoleReveal({ revealed: isRoundRevealed(data.round), disabled: finished || !last }); document.querySelector('#history-list').innerHTML = data.rounds.length ? data.rounds.slice().sort((a,b) => Number(a.playlistNumber) - Number(b.playlistNumber)).map(({ song, playlistNumber }) => { const songNumber = String(playlistNumber); const cardOwners = noPlayers ? [] : data.players.filter(player => player.card?.cells?.some(cell => !cell.empty && String(cell.number) === songNumber)).map(player => player.name); return `<div class="history-row"><b>${esc(songNumber)}</b><span>${esc(song.title)}${noPlayers ? '' : `<small class="history-card-owners"> · ${cardOwners.length ? `La tenen: ${esc(cardOwners.join(', '))}` : 'No la té ningú'}</small>`}</span><small>${esc(song.artist)}${song.year ? ` · ${song.year}` : ''}</small></div>`; }).join('') : '<span class="empty">Encara no hi ha cançons.</span>'; };
  render(game);
  mountDeviceSelector(id, game);
  const finishButton = document.querySelector('#finish-game');
  const markFinished = () => { if (poll.timer) clearInterval(poll.timer); document.querySelector('.admin-page')?.setAttribute('data-game-state', 'finished'); const title = document.querySelector('.admin-head h1'); if (title) title.textContent = 'Partida finalitzada'; finishButton.dataset.finished = 'true'; finishButton.className = 'button primary admin-next-game'; finishButton.textContent = 'Nova partida'; finishButton.disabled = false; liveMessage('#admin-feedback', 'Partida finalitzada.', 'success'); };
  if (game.status === 'finished') markFinished();
  mountAdminConsoleTvControls(id, game);
  const runControl = async (selector, url, pendingText) => { const button = document.querySelector(selector); setButtonFeedback(button, 'pending', pendingText); try { render(await api(url, {method:'POST'})); setButtonFeedback(button, 'success', 'Fet ✓'); liveMessage('#admin-feedback', 'Acció aplicada.', 'success'); setTimeout(() => setButtonFeedback(button, 'idle'), 1200); } catch (error) { setButtonFeedback(button, 'error', 'Torna-ho a provar'); liveMessage('#admin-feedback', error.message, 'error'); setTimeout(() => setButtonFeedback(button, 'idle'), 1800); } };
  mountAdminConsolePause(async button => { const action = state.game?.paused ? 'resume' : 'pause'; button.disabled = true; try { render(await api(`/api/games/${id}/${action}`, { method: 'POST' })); liveMessage('#admin-feedback', action === 'pause' ? 'Cançó pausada.' : 'Cançó represa.', 'success'); } catch (error) { liveMessage('#admin-feedback', error.message, 'error'); button.disabled = false; } });
  mountAdminConsoleReveal(() => runControl('#admin-reveal', `/api/games/${id}/reveal`, 'Revelant…'));
  mountAdminConsoleNext(async button => { button.disabled = true; try { render(await api(`/api/games/${id}/draw`, { method: 'POST' })); liveMessage('#admin-feedback', 'Cançó següent reproduïda.', 'success'); } catch (error) { button.disabled = false; liveMessage('#admin-feedback', error.message, 'error'); } });
  finishButton.addEventListener('click', async event => {
    if (finishButton.dataset.finished === 'true') { location.href = adminUrl('?new=1'); return; }
    const button = event.currentTarget;
    const winnerPlayerId = noPlayers ? null : await chooseFinalWinner(state.game?.players || []);
    if (!noPlayers && !winnerPlayerId) return;
    button.disabled = true;
    try { await api(`/api/games/${id}/close`, json({ winnerPlayerId })); render(await api(`/api/games/${id}`)); markFinished(); } catch (error) { button.disabled = false; alert(error.message); }
  });
  if (game.status !== 'finished') poll.timer = setInterval(async () => { try { const next = await api(`/api/games/${id}`); render(next); if (next.status === 'finished') markFinished(); } catch {} }, 1000);
}
