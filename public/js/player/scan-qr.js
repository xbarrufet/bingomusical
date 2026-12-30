// Escàner del QR de la sala amb la càmera.
import { loadScript } from '/js/core/dom.js';

function roomFromQr(text) {
  try { const url = new URL(String(text).trim(), location.origin); const code = (url.searchParams.get('room') || '').trim().toUpperCase(); return url.origin === location.origin && code ? code : null; } catch { return null; }
}

export async function scanRoomQr(onCode) {
  const overlay = document.createElement('div');
  overlay.className = 'scan-overlay';
  overlay.innerHTML = '<div class="scan-box"><video playsinline muted></video><p class="scan-status" role="status">Apunta la càmera al QR de la pantalla.</p><button class="button secondary" type="button" id="scan-cancel">Tanca</button></div>';
  document.body.appendChild(overlay);
  const status = overlay.querySelector('.scan-status');
  const video = overlay.querySelector('video');
  let stream = null; let stopped = false;
  const stop = () => { stopped = true; stream?.getTracks().forEach(track => track.stop()); overlay.remove(); };
  overlay.querySelector('#scan-cancel').addEventListener('click', stop);
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) { status.textContent = 'La càmera no està disponible en aquesta connexió. Escriu el codi de sala a mà.'; return; }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    await loadScript('/vendor/jsQR.js');
  } catch (error) { status.textContent = error.name === 'NotAllowedError' ? 'Has denegat l’accés a la càmera. Escriu el codi de sala a mà.' : 'No s’ha pogut obrir la càmera. Escriu el codi de sala a mà.'; stream?.getTracks().forEach(track => track.stop()); return; }
  if (stopped) { stream.getTracks().forEach(track => track.stop()); return; }
  video.srcObject = stream;
  await video.play().catch(() => {});
  const canvas = document.createElement('canvas'); const context = canvas.getContext('2d', { willReadFrequently: true });
  const tick = () => {
    if (stopped) return;
    if (video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth) {
      canvas.width = video.videoWidth; canvas.height = video.videoHeight;
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const frame = context.getImageData(0, 0, canvas.width, canvas.height);
      const result = window.jsQR(frame.data, frame.width, frame.height, { inversionAttempts: 'dontInvert' });
      if (result?.data) {
        const code = roomFromQr(result.data);
        if (code) { stop(); onCode(code); return; }
        let other = ''; try { const u = new URL(String(result.data).trim()); if (u.searchParams.get('room') && u.origin !== location.origin) other = u.origin; } catch {}
        status.textContent = other ? `Aquest QR és d’una altra instància del servidor de Bingo Musical (${other}). Obre el player des d’aquella adreça.` : 'Aquest QR no és d’una sala de Bingo Musical. Prova’n un altre.';
      }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
