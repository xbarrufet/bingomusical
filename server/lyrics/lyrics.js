const { readLyricsCache: readCache, writeLyricsCache: writeCache, lyricsMemoryCache: memoryCache } = require('../db/repositories');
const { configForGame, canonicalGameType } = require('../games-catalog');
const { createLrclibClient, defaultClient } = require('./lrclib-client');
const { currentRound, isRevealed } = require('../rounds');

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// Treu sufixos habituals de Spotify ("- Remastered 2011", "(Live)", "- From \"Pel·lícula\" Soundtrack") per millorar la coincidència.
function cleanTitle(title) {
  return String(title || '')
    .replace(/\s+-\s+(remaster(ed)?|\d{4}\s+remaster|live|mono|stereo|single version|radio edit|from\b).*$/i, '')
    .replace(/\s*\((remaster(ed)?|\d{4} remaster|live|mono|stereo|from\b)[^)]*\)\s*$/i, '')
    .trim();
}
// Una cançó s'identifica per l'id de Spotify (així es pot precarregar el catàleg BSO amb tools/catalog-prep/backfill_lyrics.py);
// només les que no en tenen (playlists locals de prova) es distingeixen per artista i títol.
const spotifyLyricsKey = spotifyId => `spotify:${spotifyId}`;
function lyricsKey(song) {
  if (song.spotifyId) return spotifyLyricsKey(song.spotifyId);
  return `${normalizeText(song.artist)}|${normalizeText(cleanTitle(song.title))}`;
}

const isHitsterGame = game => ['hitster-bso', 'hitster-hits'].includes(canonicalGameType(game?.gameType));

function lyricsMode(game) {
  // Hitster no té camp `lyrics`: la lletra només surt un cop revelada la ronda, perquè podria delatar la resposta.
  if (isHitsterGame(game)) return 'after-reveal';
  const mode = configForGame(game).lyrics;
  return ['off', 'after-reveal', 'always'].includes(mode) ? mode : 'after-reveal';
}

// Converteix un text LRC ("[01:02.50] Vers") en línies ordenades { timeMs, text }.
function parseLrc(text) {
  const lines = [];
  for (const raw of String(text || '').split(/\r?\n/)) {
    const stamps = [...raw.matchAll(/\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g)];
    if (!stamps.length) continue;
    const lyric = raw.replace(/\[[^\]]*\]/g, '').trim();
    for (const stamp of stamps) {
      const fraction = stamp[3] ? Number(stamp[3].padEnd(3, '0').slice(0, 3)) : 0;
      lines.push({ timeMs: Number(stamp[1]) * 60000 + Number(stamp[2]) * 1000 + fraction, text: lyric });
    }
  }
  return lines.sort((a, b) => a.timeMs - b.timeMs);
}

// Índex de la línia activa: l'última amb timeMs <= elapsedMs, o -1 si encara no ha començat.
function activeLineIndex(lines, elapsedMs) {
  let low = 0;
  let high = lines.length - 1;
  let result = -1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (lines[middle].timeMs <= elapsedMs) {
      result = middle;
      low = middle + 1;
    } else high = middle - 1;
  }
  return result;
}

// Totes les peticions passen pel client amb limitador. `options.fetchImpl` (tests) crea un client propi sense espera.
async function lrclibRequest(path, params, { client: given, fetchImpl, priority } = {}) {
  const client = given || (fetchImpl ? createLrclibClient({ fetchImpl, minIntervalMs: 1, maxPerMinute: 1000000 }) : defaultClient);
  return client.request(path, params, { priority });
}

function usable(item) {
  return item && !item.instrumental && (item.syncedLyrics || item.plainLyrics);
}

// Retorna { status: 'found'|'not_found', syncedLrc, plain, durationSeconds }. Llança si LRCLIB falla.
async function fetchLrclib(song, options = {}) {
  const title = cleanTitle(song.title);
  const artist = String(song.artist || '').trim();
  const durationSeconds = song.durationMs ? Math.round(song.durationMs / 1000) : null;
  let match = null;
  if (durationSeconds) {
    const exact = await lrclibRequest('/api/get', { track_name: title, artist_name: artist, duration: String(durationSeconds) }, options);
    if (usable(exact)) match = exact;
  }
  if (!match) {
    const results = (await lrclibRequest('/api/search', { track_name: title, artist_name: artist }, options)) || [];
    const candidates = results.filter(usable).filter(item => !durationSeconds || Math.abs(Number(item.duration) - durationSeconds) <= 8);
    match = candidates.find(item => item.syncedLyrics) || candidates[0] || null;
  }
  // Hitster BSO: l'artista de Spotify (sovint un actor o un compositor) pot no coincidir amb el de LRCLIB (el títol de la pel·lícula).
  // Només amb `looseArtist` es torna a provar sense artista, exigint el mateix títol i una durada molt propera.
  if (!match && options.looseArtist && durationSeconds) {
    const results = (await lrclibRequest('/api/search', { track_name: title }, options)) || [];
    const candidates = results
      .filter(usable)
      .filter(item => normalizeText(item.trackName) === normalizeText(title) && Math.abs(Number(item.duration) - durationSeconds) <= 5);
    match = candidates.find(item => item.syncedLyrics) || candidates[0] || null;
  }
  if (!match) return { status: 'not_found', syncedLrc: null, plain: null, durationSeconds };
  return {
    status: 'found',
    syncedLrc: match.syncedLyrics || null,
    plain: match.plainLyrics || null,
    durationSeconds: Number(match.duration) || durationSeconds
  };
}

// Revisió manual (Settings): candidats de LRCLIB per a una cerca lliure, amb prioritat interactiva.
function lrclibCandidate(item) {
  const text = String(item.plainLyrics || '')
    .split('\n')
    .filter(line => line.trim())
    .slice(0, 4)
    .join(' / ');
  return {
    id: item.id,
    trackName: item.trackName,
    artistName: item.artistName,
    albumName: item.albumName,
    duration: Number(item.duration) || null,
    instrumental: Boolean(item.instrumental),
    synced: Boolean(item.syncedLyrics),
    preview: text
  };
}

async function searchLrclib({ track, artist }, options = {}) {
  const params = { track_name: cleanTitle(track || '') };
  if (String(artist || '').trim()) params.artist_name = String(artist).trim();
  if (!params.track_name) return [];
  const results = (await lrclibRequest('/api/search', params, { priority: 'interactive', ...options })) || [];
  return results.filter(usable).slice(0, 15).map(lrclibCandidate);
}

// Retorna el registre `found` d'una lletra de LRCLIB pel seu id (mai es fia del que envia el client) o null si no hi és.
async function fetchLrclibById(lrclibId, options = {}) {
  const id = Number(lrclibId);
  if (!Number.isInteger(id) || id <= 0) return null;
  const item = await lrclibRequest(`/api/get/${id}`, {}, { priority: 'interactive', ...options });
  if (!usable(item)) return null;
  return {
    status: 'found',
    syncedLrc: item.syncedLyrics || null,
    plain: item.plainLyrics || null,
    durationSeconds: Number(item.duration) || null
  };
}

// Obté la lletra d'una cançó: de la cache o de LRCLIB. No llança: si LRCLIB falla retorna { status: 'error' } sense guardar res.
async function ensureLyrics(song, options = {}) {
  const key = lyricsKey(song);
  try {
    const cached = (await readCache([key])).get(key);
    if (cached) return { ...cached, fromCache: true };
    const found = await fetchLrclib(song, options);
    return { ...(await writeCache(key, found)), fromCache: false };
  } catch (error) {
    // Un 429 no és «sense lletra»: no es desa a la cache i es marca perquè la precàrrega es pugui reprendre.
    if (error.rateLimited)
      return { key, status: 'error', rateLimited: true, retryAfterMs: error.retryAfterMs, error: error.message, fromCache: false };
    return { key, status: 'error', error: error.message, fromCache: false };
  }
}

// Processa un lot de cançons a partir de `offset` i retorna el progrés acumulat des del principi.
// Les cançons es processen una per una (sempre amb prioritat `background`) i el lot es talla en esgotar el
// pressupost de temps o si LRCLIB limita; `done` només inclou les cançons realment resoltes.
const PREFETCH_BATCH_SIZE = 3;
const PREFETCH_BUDGET_MS = 8000;
async function prefetchBatch(game, { offset = 0, size = PREFETCH_BATCH_SIZE, budgetMs = PREFETCH_BUDGET_MS } = {}, options = {}) {
  if (lyricsMode(game) === 'off') return { mode: 'off', done: 0, total: 0, found: 0, missing: 0, pending: 0, fetched: 0, tookMs: 0 };
  const songs = game.playlist?.songs || [];
  const total = songs.length;
  const start = Math.min(Math.max(Number.parseInt(offset, 10) || 0, 0), total);
  const batch = songs.slice(start, start + size);
  const startedAt = Date.now();
  const client = options.client || defaultClient;
  let processed = 0;
  let fetched = 0;
  let limited = null;
  for (const song of batch) {
    if (processed > 0 && Date.now() - startedAt >= budgetMs) break;
    if (client.pausedForMs() > 0 && !(await readCache([lyricsKey(song)])).size) {
      limited = client.pausedForMs();
      break;
    }
    const result = await ensureLyrics(song, { ...options, priority: 'background' });
    if (result.rateLimited) {
      limited = result.retryAfterMs;
      break;
    }
    processed++;
    if (!result.fromCache) fetched++;
  }
  const done = start + processed;
  const cache = await readCache(songs.map(lyricsKey)).catch(() => new Map());
  const found = songs.slice(0, done).filter(song => cache.get(lyricsKey(song))?.status === 'found').length;
  const pending = songs.slice(done).filter(song => !cache.has(lyricsKey(song))).length;
  return {
    mode: lyricsMode(game),
    done,
    total,
    found,
    missing: done - found,
    pending,
    fetched,
    tookMs: Date.now() - startedAt,
    ...(limited !== null ? { rateLimited: true, retryAfterMs: limited } : {})
  };
}

// Lletra que es pot mostrar ara a la TV; la política de visibilitat es decideix aquí, al servidor.
async function lyricsPayload(game, options = {}) {
  const mode = lyricsMode(game);
  const last = currentRound(game);
  const base = { mode, available: false, number: game.rounds?.length || 0, offsetMs: game.playback?.offsetMs || 0 };
  if (mode === 'off' || game.status !== 'playing' || !last) return base;
  if (mode === 'after-reveal' && !isRevealed(last)) return base;
  const song = {
    spotifyId: last.song.spotifyId,
    title: last.song.title,
    artist: last.song.lyricsArtist || last.song.artist,
    durationMs: last.song.durationMs
  };
  const record = await ensureLyrics(song, { ...options, looseArtist: isHitsterGame(game) });
  if (record.status !== 'found') return base;
  const lines = parseLrc(record.syncedLrc);
  if (lines.length) return { ...base, available: true, synced: true, lines };
  return record.plain ? { ...base, available: true, synced: false, lines: [], plain: record.plain } : base;
}

module.exports = {
  lyricsKey,
  spotifyLyricsKey,
  lyricsMode,
  parseLrc,
  activeLineIndex,
  cleanTitle,
  fetchLrclib,
  searchLrclib,
  fetchLrclibById,
  ensureLyrics,
  prefetchBatch,
  lyricsPayload,
  readCache,
  memoryCache
};
