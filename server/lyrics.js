const { supabase, supabaseConfigured } = require('./db/supabase');
const { configForGame } = require('./games-catalog');

const LRCLIB_USER_AGENT = 'BingoMusical/1.0';
const NOT_FOUND_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const memoryCache = new Map();

function lrclibBase() { return String(process.env.LRCLIB_BASE_URL || 'https://lrclib.net').replace(/\/+$/, ''); }
function normalizeText(value) { return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }

// Treu sufixos habituals de Spotify ("- Remastered 2011", "(Live)") per millorar la coincidència.
function cleanTitle(title) {
  return String(title || '').replace(/\s+-\s+(remaster(ed)?|\d{4}\s+remaster|live|mono|stereo|single version|radio edit).*$/i, '').replace(/\s*\((remaster(ed)?|\d{4} remaster|live|mono|stereo)[^)]*\)\s*$/i, '').trim();
}
function lyricsKey(song) { return `${normalizeText(song.artist)}|${normalizeText(cleanTitle(song.title))}`; }

function lyricsMode(game) {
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
  let low = 0; let high = lines.length - 1; let result = -1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (lines[middle].timeMs <= elapsedMs) { result = middle; low = middle + 1; } else high = middle - 1;
  }
  return result;
}

async function lrclibRequest(path, params, { fetchImpl = fetch, timeoutMs = 6000 } = {}) {
  const url = `${lrclibBase()}${path}?${new URLSearchParams(params)}`;
  const response = await fetchImpl(url, { headers: { 'User-Agent': LRCLIB_USER_AGENT }, signal: AbortSignal.timeout(timeoutMs) });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`LRCLIB ha respost ${response.status}`);
  return response.json();
}

function usable(item) { return item && !item.instrumental && (item.syncedLyrics || item.plainLyrics); }

// Retorna { status: 'found'|'not_found', syncedLrc, plain, durationSeconds }. Llança si LRCLIB falla.
async function fetchLrclib(song, options = {}) {
  const title = cleanTitle(song.title); const artist = String(song.artist || '').trim();
  const durationSeconds = song.durationMs ? Math.round(song.durationMs / 1000) : null;
  let match = null;
  if (durationSeconds) {
    const exact = await lrclibRequest('/api/get', { track_name: title, artist_name: artist, duration: String(durationSeconds) }, options);
    if (usable(exact)) match = exact;
  }
  if (!match) {
    const results = await lrclibRequest('/api/search', { track_name: title, artist_name: artist }, options) || [];
    const candidates = results.filter(usable).filter(item => !durationSeconds || Math.abs(Number(item.duration) - durationSeconds) <= 8);
    match = candidates.find(item => item.syncedLyrics) || candidates[0] || null;
  }
  if (!match) return { status: 'not_found', syncedLrc: null, plain: null, durationSeconds };
  return { status: 'found', syncedLrc: match.syncedLyrics || null, plain: match.plainLyrics || null, durationSeconds: Number(match.duration) || durationSeconds };
}

function fresh(record) { return record && (record.status === 'found' || Date.now() - new Date(record.fetchedAt).getTime() < NOT_FOUND_TTL_MS); }
function fromRow(row) { return { key: row.key, status: row.status, syncedLrc: row.synced_lrc, plain: row.plain, fetchedAt: row.fetched_at }; }

async function readCache(keys) {
  const wanted = [...new Set(keys)]; const result = new Map();
  if (!supabaseConfigured) { for (const key of wanted) if (fresh(memoryCache.get(key))) result.set(key, memoryCache.get(key)); return result; }
  if (!wanted.length) return result;
  const { data, error } = await supabase.from('song_lyrics').select('*').in('key', wanted);
  if (error) throw error;
  for (const row of data || []) { const record = fromRow(row); if (fresh(record)) result.set(record.key, record); }
  return result;
}

async function writeCache(key, found) {
  const record = { key, status: found.status, syncedLrc: found.syncedLrc, plain: found.plain, fetchedAt: new Date().toISOString() };
  if (!supabaseConfigured) { memoryCache.set(key, record); return record; }
  const { error } = await supabase.from('song_lyrics').upsert({ key, status: found.status, synced_lrc: found.syncedLrc, plain: found.plain, source: 'lrclib', duration_seconds: found.durationSeconds, fetched_at: record.fetchedAt });
  if (error) throw error;
  return record;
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
    return { key, status: 'error', error: error.message, fromCache: false };
  }
}

// Processa un lot de cançons a partir de `offset` i retorna el progrés acumulat des del principi.
async function prefetchBatch(game, { offset = 0, size = 5 } = {}, options = {}) {
  if (lyricsMode(game) === 'off') return { mode: 'off', done: 0, total: 0, found: 0, missing: 0, pending: 0, fetched: 0, tookMs: 0 };
  const songs = game.playlist?.songs || []; const total = songs.length;
  const start = Math.min(Math.max(Number.parseInt(offset, 10) || 0, 0), total);
  const batch = songs.slice(start, start + size);
  const startedAt = Date.now();
  const results = await Promise.all(batch.map(song => ensureLyrics(song, options)));
  const done = start + batch.length;
  const cache = await readCache(songs.map(lyricsKey)).catch(() => new Map());
  const found = songs.slice(0, done).filter(song => cache.get(lyricsKey(song))?.status === 'found').length;
  const pending = songs.slice(done).filter(song => !cache.has(lyricsKey(song))).length;
  return { mode: lyricsMode(game), done, total, found, missing: done - found, pending, fetched: results.filter(item => !item.fromCache).length, tookMs: Date.now() - startedAt };
}

// Lletra que es pot mostrar ara a la TV; la política de visibilitat es decideix aquí, al servidor.
async function lyricsPayload(game, options = {}) {
  const mode = lyricsMode(game); const last = game.drawn.at(-1);
  const base = { mode, available: false, number: game.drawn.length, offsetMs: game.playback?.offsetMs || 0 };
  if (mode === 'off' || game.status !== 'playing' || !last) return base;
  if (mode === 'after-reveal' && !last.revealed) return base;
  const song = { title: last.title, artist: last.artist, durationMs: last.durationMs };
  const record = await ensureLyrics(song, options);
  if (record.status !== 'found') return base;
  const lines = parseLrc(record.syncedLrc);
  if (lines.length) return { ...base, available: true, synced: true, lines };
  return record.plain ? { ...base, available: true, synced: false, lines: [], plain: record.plain } : base;
}

module.exports = { lyricsKey, lyricsMode, parseLrc, activeLineIndex, cleanTitle, fetchLrclib, ensureLyrics, prefetchBatch, lyricsPayload, readCache, memoryCache };
