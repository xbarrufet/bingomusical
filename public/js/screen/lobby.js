// Peces de la sala d'espera comunes a tots els jocs de la TV: QR d'unió, llista de jugadors i botó «Començar partida».
import { api } from '/js/core/api.js';
import { loadScript } from '/js/core/dom.js';
import { esc } from '/js/core/format.js';

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '::1'];

// URL d'unió i QR en SVG. Si el servidor de xarxa o la llibreria del QR fallen, la URL es mostra igualment sense QR.
export async function loadJoinInfo(id, alt = 'QR per unir-se a la partida') {
  const room = encodeURIComponent(id);
  let joinUrl = `${location.origin}/player?room=${room}`;
  try {
    const network = await api('/api/network');
    joinUrl = `${LOCAL_HOSTS.includes(location.hostname) ? network.origin : location.origin}/player?room=${room}`;
    await loadScript('/vendor/qrcode.js');
    const qr = qrcode(0, 'M');
    qr.addData(joinUrl);
    qr.make();
    return { joinUrl, qrSvg: qr.createSvgTag({ cellSize: 8, margin: 2, scalable: true, alt }) };
  } catch {
    return { joinUrl, qrSvg: '' };
  }
}

export function joinPanelHtml({ id, joinUrl, qrSvg, title = 'Uneix-te a la partida', hint = 'Escaneja per triar el teu nom' }) {
  return `
    <div class="screen-qr-head" id="screen-qr-head">
      <div class="eyebrow">${esc(title)}</div>
      <div class="screen-qr-code">${qrSvg}</div>
      <strong>${esc(hint)}</strong>
      <div class="join-url">${esc(joinUrl)}</div>
      <div class="screen-room-code">Codi de sala <b>${esc(id)}</b></div>
    </div>`;
}

export const noPlayersHtml = () => `
  <div class="screen-no-players" id="screen-no-players">
    <b>Aquesta partida no accepta jugadors</b>
    <span>Les cançons es descobreixen al ritme de l'organitzador.</span>
  </div>`;

export const playersZoneHtml = () => `
  <div class="screen-players-zone">
    <div class="eyebrow">Jugadors connectats</div>
    <div class="screen-players is-vertical" id="screen-players"></div>
  </div>`;

export const playerChipHtml = player =>
  `<div class="screen-player"><span class="player-dot ${player.connected ? 'connected' : ''}"></span>${esc(player.name)}</div>`;

export const connectedPlayers = data => (data.players || []).filter(player => player.connected).length;

export function startButtonLabel(connected) {
  if (!connected) return 'Esperant jugadors';
  return `Començar partida · ${connected} ${connected === 1 ? 'jugador' : 'jugadors'}`;
}
