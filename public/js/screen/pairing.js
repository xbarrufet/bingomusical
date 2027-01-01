// Vinculació de la TV des del panell: manual (codi) i automàtica («Monitor en aquesta pantalla»).
import { api, json } from '/js/core/api.js';
import { setButtonFeedback } from '/js/core/dom.js';

// Llença una pestanya SmartTV i la vincula a la partida: la pestanya envia el seu codi per postMessage i aquí es vincula.
export function launchLinkedTv(id, button) {
  const tab = window.open('/smarttv?autopair=1', '_blank');
  if (!tab) { setButtonFeedback(button, 'error', 'Pestanya bloquejada'); setTimeout(() => setButtonFeedback(button, 'idle'), 3000); return; }
  setButtonFeedback(button, 'pending', 'Vinculant…');
  const stop = () => { window.removeEventListener('message', listener); clearTimeout(timer); };
  const finish = (state, text) => { stop(); setButtonFeedback(button, state, text); setTimeout(() => setButtonFeedback(button, 'idle'), 3000); };
  const listener = async event => {
    if (event.origin !== location.origin || event.source !== tab || event.data?.type !== 'tv-pair-code') return;
    stop();
    try { await api(`/api/games/${encodeURIComponent(id)}/tv/pair`, json({ code: String(event.data.code || '').toUpperCase() })); finish('success', 'SmartTV vinculada'); }
    catch { finish('error', 'No s’ha vinculat: usa «Monitor a la SmartTV»'); }
  };
  const timer = setTimeout(() => finish('idle'), 60000);
  window.addEventListener('message', listener);
}

// Vincula una Smart TV a la partida: l'organitzador escriu el codi que mostra /smarttv.
export function pairTvDialog(id) {
  if (document.querySelector('#tv-pair-dialog')) return;
  const overlay = document.createElement('div');
  overlay.className = 'scan-overlay'; overlay.id = 'tv-pair-dialog';
  overlay.innerHTML = '<div class="scan-box tv-pair-dialog" role="dialog" aria-modal="true" aria-label="Monitor a la SmartTV"><h2>Monitor a la SmartTV</h2><p class="scan-status">Obre <b>/smarttv</b> a la TV i escriu aquí el codi que hi surt.</p><input id="tv-pair-input" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="6" placeholder="Codi de la TV" aria-label="Codi de la TV" /><p class="scan-status" id="tv-pair-msg" role="status"></p><div class="wizard-actions"><button class="button secondary" id="tv-pair-close" type="button">Tanca</button><button class="button primary" id="tv-pair-go" type="button">Vincula</button></div></div>';
  document.body.appendChild(overlay);
  const input = overlay.querySelector('#tv-pair-input'); const message = overlay.querySelector('#tv-pair-msg'); const go = overlay.querySelector('#tv-pair-go');
  const close = () => overlay.remove();
  overlay.querySelector('#tv-pair-close').addEventListener('click', close);
  overlay.addEventListener('click', event => { if (event.target === overlay) close(); });
  const submit = async () => {
    const code = input.value.trim().toUpperCase();
    if (!code) { message.textContent = 'Escriu el codi que mostra la TV.'; return; }
    go.disabled = true; message.textContent = 'Vinculant…';
    try { await api(`/api/games/${encodeURIComponent(id)}/tv/pair`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) }); message.textContent = 'TV vinculada. Ja pots controlar la partida amb el comandament.'; input.disabled = true; go.hidden = true; overlay.querySelector('#tv-pair-close').textContent = 'Fet'; }
    catch (error) { message.textContent = error.message; go.disabled = false; input.focus(); input.select(); }
  };
  go.addEventListener('click', submit);
  input.addEventListener('keydown', event => { if (event.key === 'Enter') submit(); if (event.key === 'Escape') close(); });
  input.focus();
}
