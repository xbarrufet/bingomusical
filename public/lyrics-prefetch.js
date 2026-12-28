// Bucle de precàrrega de lletres del wizard, sense DOM perquè es pugui provar des de Node.
// `fetchBatch(offset)` retorna el progrés del servidor; si porta `rateLimited`, s'espera `retryAfterMs` i es
// continua des de `done` (la primera cançó no processada). `isCurrent()` cancel·la el bucle si n'hi ha un de nou.
async function runLyricsPrefetch({ fetchBatch, onProgress, onPause, wait, isCurrent }) {
  let offset = 0;
  while (isCurrent()) {
    const progress = await fetchBatch(offset);
    if (!isCurrent()) return;
    if (!progress.total) { onProgress(progress, { empty: true }); return; }
    onProgress(progress);
    offset = progress.done;
    if (progress.rateLimited) { onPause(progress.retryAfterMs, progress); await wait(progress.retryAfterMs); continue; }
    if (progress.done >= progress.total) return;
  }
}
if (typeof module !== 'undefined') module.exports = { runLyricsPrefetch };
