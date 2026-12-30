// Selector del dispositiu de Spotify on sona la partida (pantalles de control). Depèn d'`api` i `esc` d'app.js.
import { api } from '/js/core/api.js';
import { esc } from '/js/core/format.js';

const DEVICE_AUTO = '';

const DEVICE_JSON = { 'Content-Type': 'application/json' };

export function deviceSelectorHtml() {
  return '<section class="device-selector" id="device-selector"><label for="device-select">Dispositiu Spotify</label><select id="device-select" disabled><option value="">Automàtic (dispositiu actiu)</option></select><button class="button secondary" id="device-refresh" type="button" title="Actualitza la llista de dispositius">↻ Actualitza</button><p class="device-note" id="device-note" role="status" hidden></p></section>';
}

// Omple el selector i el manté sincronitzat amb la partida. Retorna res; exposa `window.deviceSelectorUpdate(game)`.
export function mountDeviceSelector(gameId, game) {
  const select = document.querySelector('#device-select'); const refresh = document.querySelector('#device-refresh'); const note = document.querySelector('#device-note');
  if (!select) return;
  let chosen = game?.deviceId || DEVICE_AUTO; let devices = []; let listError = ''; let warned = false;
  const showNote = text => { note.textContent = text || ''; note.hidden = !text; };
  const paint = () => {
    const missing = chosen && !devices.some(item => item.id === chosen);
    const options = [`<option value="">Automàtic (dispositiu actiu)</option>`]
      .concat(devices.map(item => `<option value="${esc(item.id)}" ${item.isRestricted ? 'disabled' : ''}>${esc(item.name)} · ${esc(item.type)}${item.isActive ? ' · actiu' : ''}${item.isRestricted ? ' · no controlable' : ''}</option>`));
    if (missing) options.push(`<option value="${esc(chosen)}">Dispositiu triat (no disponible)</option>`);
    select.innerHTML = options.join(''); select.value = chosen; select.disabled = false;
  };
  const load = async () => {
    refresh.disabled = true;
    try { devices = await api('/api/spotify/devices'); listError = ''; }
    catch (error) { devices = []; listError = error.message || 'No s’han pogut carregar els dispositius'; }
    finally { refresh.disabled = false; }
    paint();
    if (listError) showNote(listError);
    else if (chosen && !devices.some(item => item.id === chosen)) showNote('El dispositiu triat no està disponible ara: sonarà al dispositiu actiu de Spotify.');
    else if (!devices.length) showNote('Spotify no veu cap dispositiu. Obre Spotify en un mòbil, ordinador o altaveu i actualitza.');
    else showNote('');
  };
  select.addEventListener('change', async () => {
    const previous = chosen; select.disabled = true;
    try { const updated = await api(`/api/games/${gameId}/device`, { method: 'POST', headers: DEVICE_JSON, body: JSON.stringify({ deviceId: select.value || null }) }); chosen = updated.deviceId || DEVICE_AUTO; showNote(''); }
    catch (error) { chosen = previous; showNote(error.message); }
    paint();
  });
  refresh.addEventListener('click', load);
  window.deviceSelectorUpdate = data => {
    if (!data || data.deviceId === undefined) return;
    if ((data.deviceId || DEVICE_AUTO) !== chosen) { chosen = data.deviceId || DEVICE_AUTO; paint(); }
    if (data.playbackWarning) { warned = true; showNote(data.playbackWarning); }
    else if (warned) { warned = false; showNote(''); }
  };
  load();
}
