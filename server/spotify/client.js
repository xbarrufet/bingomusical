const { importedPlaylists } = require('../state');
const log = require('../logger');
const { spotifyRedirectUri, spotifyScopes } = require('./config');
const credentialsStore = require('./credentials');
const { minimumPlaylistSongs, maximumPlaylistSongs } = require('../config');
// Rang del Bingo (el que s'usa si el llistat no indica joc).
const bingoPlaylistLimits = () => ({ min: minimumPlaylistSongs(), max: maximumPlaylistSongs() });

const accessTokens = new Map();
credentialsStore.onConnectionDropped(ownerId => accessTokens.delete(ownerId));
function spotifyPlaylistId(url) {
  const value = String(url || '').trim();
  return (
    value.match(/open\.spotify\.com\/(?:intl-[^/]+\/)?playlist\/([A-Za-z0-9]+)/)?.[1] ||
    value.match(/^spotify:playlist:([A-Za-z0-9]+)$/)?.[1] ||
    value.match(/^([A-Za-z0-9]{10,})$/)?.[1] ||
    null
  );
}
// ID de cançó a partir d'un ID net, una URI (spotify:track:...) o una URL d'open.spotify.com.
function spotifyTrackId(input) {
  const value = String(input || '').trim();
  return (
    value.match(/open\.spotify\.com\/(?:intl-[^/]+\/)?track\/([A-Za-z0-9]+)/)?.[1] ||
    value.match(/^spotify:track:([A-Za-z0-9]+)$/)?.[1] ||
    value.match(/^([A-Za-z0-9]{10,30})$/)?.[1] ||
    null
  );
}
function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

async function spotifyTokenRequest(params, credentials) {
  if (!credentials?.clientId || !credentials?.clientSecret) throw new Error('Configura primer les credencials de Spotify');
  const basic = Buffer.from(`${credentials.clientId}:${credentials.clientSecret}`).toString('base64');
  const response = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { Authorization: `Basic ${basic}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params)
  });
  const raw = await response.text();
  let data;
  try {
    data = raw ? JSON.parse(raw) : {};
  } catch {
    throw new Error(`Spotify ha retornat una resposta inesperada (${response.status})`);
  }
  if (!response.ok) {
    const error = new Error(data.error_description || 'No s’ha pogut autenticar amb Spotify');
    error.spotifyError = data.error;
    throw error;
  }
  return data;
}
function credentialsError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}
async function validateSpotifyCredentials(credentials) {
  try {
    await spotifyTokenRequest({ grant_type: 'client_credentials' }, credentials);
  } catch (error) {
    if (error.spotifyError === 'invalid_client' || error.spotifyError === 'invalid_request')
      throw credentialsError('Spotify no accepta aquest Client ID i Client Secret. Comprova que els has copiat bé.');
    throw credentialsError(`No s’han pogut validar les credencials amb Spotify: ${error.message}`, 502);
  }
}
async function spotifyAccessToken(organizerId) {
  if (process.env.NODE_ENV === 'test' && process.env.SPOTIFY_TEST_ACCESS_TOKEN) return process.env.SPOTIFY_TEST_ACCESS_TOKEN;
  if (!organizerId) throw new Error('Cal iniciar sessió com a organitzador');
  const cached = accessTokens.get(organizerId);
  if (cached && Date.now() < cached.expiresAt - 60000) return cached.accessToken;
  const credentials = await credentialsStore.getCredentials(organizerId);
  if (!credentials) throw Object.assign(new Error('Configura primer les credencials de Spotify'), { code: 'spotify_not_connected' });
  const refreshToken = await credentialsStore.getRefreshToken(organizerId);
  let token;
  try {
    token = await spotifyTokenRequest({ grant_type: 'refresh_token', refresh_token: refreshToken }, credentials);
  } catch (error) {
    log.warn('external.error', {
      service: 'spotify',
      operation: 'token_refresh',
      organizerId,
      reason: error.spotifyError || 'token_request_failed',
      message: error.message
    });
    throw error;
  }
  log.debug('external.token_refreshed', { service: 'spotify', organizerId });
  accessTokens.set(organizerId, { accessToken: token.access_token, expiresAt: Date.now() + Number(token.expires_in || 3600) * 1000 });
  if (token.refresh_token) await credentialsStore.rotateRefreshToken(organizerId, token.refresh_token);
  return token.access_token;
}
function spotifyError(message, status) {
  const error = new Error(message);
  error.status = status;
  return error;
}
async function spotifyRequest(url, options = {}, organizerId, retry = true) {
  const token = await spotifyAccessToken(organizerId);
  const started = Date.now();
  const response = await fetch(url, { ...options, headers: { ...(options.headers || {}), Authorization: `Bearer ${token}` } });
  if (response.status === 401 && retry) {
    log.warn('external.retry', { service: 'spotify', path: new URL(url).pathname, status: 401, reason: 'token_expired' });
    accessTokens.delete(organizerId);
    return spotifyRequest(url, options, organizerId, false);
  }
  if (!response.ok) {
    let detail = '';
    try {
      detail = (await response.json()).error?.message || '';
    } catch {}
    const pathname = new URL(url).pathname;
    const requestId = response.headers?.get?.('x-spotify-request-id') || '';
    const failure = {
      service: 'spotify',
      method: options.method || 'GET',
      path: pathname,
      status: response.status,
      message: detail || undefined,
      spotifyRequestId: requestId || undefined
    };
    if (response.status === 429) {
      const retryAfter = Number(response.headers?.get?.('retry-after'));
      log.warn('external.rate_limited', {
        ...failure,
        retryAfterMs: Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : undefined
      });
    } else log.warn('external.error', failure);
    if (response.status === 404 && pathname === '/v1/me/player/play')
      throw spotifyError('No hi ha cap dispositiu Spotify actiu per reproduir la cançó', 404);
    if (response.status === 403 && pathname === '/v1/me/player/play')
      throw spotifyError(
        `Spotify ha rebutjat la reproducció${detail ? `: ${detail}` : ''}. Obre Spotify, inicia una cançó en un dispositiu actiu i comprova que aquest usuari està autoritzat a l’app de Spotify.`,
        403
      );
    throw spotifyError(
      `Spotify ha retornat l’error ${response.status} a ${pathname}${detail ? `: ${detail}` : ''}${requestId ? ` (request-id ${requestId})` : ''}`,
      response.status
    );
  }
  log.debug('external.request', {
    service: 'spotify',
    method: options.method || 'GET',
    path: new URL(url).pathname,
    status: response.status,
    durationMs: Date.now() - started
  });
  if (response.status === 204 || (options.method === 'PUT' && /\/me\/player\/(pause|play|seek)$/.test(new URL(url).pathname))) return null;
  const raw = await response.text();
  if (!raw.trim()) return null;
  try {
    return raw ? JSON.parse(raw) : {};
  } catch {
    const error = new Error(`Resposta invàlida de Spotify a ${new URL(url).pathname}`);
    error.status = response.status;
    error.responseBody = raw.slice(0, 2000);
    throw error;
  }
}

// `limits` ({ min, max }) és opcional: només es comprova la mida si el joc té rang.
// Tall al màxim del joc: tria `max` cançons a l'atzar (Fisher-Yates) i les renumera; si no se supera, no toca res.
function sampleSongs(songs, max) {
  if (!max || songs.length <= max) return songs;
  const pool = songs.slice();
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, max).map((song, index) => ({ ...song, number: index + 1 }));
}
async function loadSpotifyPlaylist(url, organizerId, limits = null) {
  const playlistId = spotifyPlaylistId(url);
  if (!playlistId) throw new Error('Introdueix una URL de playlist de Spotify vàlida');
  const metadata = await spotifyRequest(`https://api.spotify.com/v1/playlists/${playlistId}`, {}, organizerId);
  const songs = [];
  let next = `https://api.spotify.com/v1/playlists/${playlistId}/items?limit=50`;
  while (next) {
    const page = await spotifyRequest(next, {}, organizerId);
    for (const entry of page.items || []) {
      const track = entry.item || entry.track;
      if (!track?.uri || track.is_local || !track.name) continue;
      songs.push({
        number: songs.length + 1,
        title: String(track.name).trim(),
        artist: String(track.artists?.[0]?.name || '').trim(),
        year: String(track.album?.release_date || '').slice(0, 4) || null,
        uri: track.uri,
        spotifyId: track.id || null,
        isrc: track.external_ids?.isrc || null,
        image: track.album?.images?.[0]?.url || null,
        durationMs: track.duration_ms || null
      });
    }
    next = page.next || null;
  }
  const uniqueSongs = songs
    .filter((song, index, list) => list.findIndex(item => item.uri === song.uri) === index)
    .map((song, index) => ({ ...song, number: index + 1 }));
  if (!uniqueSongs.length) throw new Error('La playlist no té cap cançó disponible');
  if (limits && uniqueSongs.length < limits.min)
    throw new Error(`La playlist ha de tenir entre ${limits.min} i ${limits.max} cançons disponibles (n’hi ha ${uniqueSongs.length})`);
  const playlist = {
    id: `spotify-${playlistId}`,
    file: null,
    name: String(metadata.name || `Playlist ${playlistId}`),
    description: String(metadata.description || 'Playlist carregada des de Spotify'),
    spotifyUrl: `https://open.spotify.com/playlist/${playlistId}`,
    songCount: uniqueSongs.length,
    songs: uniqueSongs
  };
  importedPlaylists.set(playlist.id, playlist);
  const chosen = sampleSongs(uniqueSongs, limits?.max);
  return chosen === uniqueSongs ? playlist : { ...playlist, songCount: chosen.length, songs: chosen };
}
// `limits`: rang del joc; `null` = sense rang (totes les playlists amb alguna cançó). Per defecte, el del Bingo.
async function listSpotifyPlaylists(organizerId, limits = bingoPlaylistLimits()) {
  const playlists = [];
  let next = 'https://api.spotify.com/v1/me/playlists?limit=50';
  while (next) {
    const page = await spotifyRequest(next, {}, organizerId);
    for (const item of page.items || []) {
      const songCount = Number(item.items?.total ?? item.tracks?.total ?? 0);
      if (songCount < (limits?.min ?? 1) || songCount > (limits?.max ?? Infinity)) continue;
      playlists.push({
        id: `spotify-${item.id}`,
        name: String(item.name || 'Playlist'),
        description: String(item.description || 'Playlist de Spotify'),
        spotifyUrl: item.external_urls?.spotify || `https://open.spotify.com/playlist/${item.id}`,
        songCount,
        songs: []
      });
    }
    next = page.next || null;
  }
  return playlists;
}
async function trackCoverForSong(song, organizerId) {
  if (song.image) return [{ url: song.image }];
  // Playlists importades abans de desar la portada: es demana la pista a Spotify. Si falla, la cançó sona igual, sense portada.
  const id = song.spotifyId || String(song.uri || '').split(':')[2];
  if (!id) return [];
  try {
    return (await spotifyRequest(`https://api.spotify.com/v1/tracks/${encodeURIComponent(id)}`, {}, organizerId))?.album?.images || [];
  } catch {
    return [];
  }
}
async function spotifyTrackForSong(game, song, organizerId) {
  if (song.uri)
    return {
      uri: song.uri,
      name: song.title,
      artists: [{ name: song.artist }],
      album: { images: await trackCoverForSong(song, organizerId) }
    };
  const playlistId = spotifyPlaylistId(game.playlist.spotifyUrl);
  if (!playlistId) throw new Error('La playlist no té una URL de Spotify vàlida');
  if (!game.spotifyTracks) {
    const data = await spotifyRequest(`https://api.spotify.com/v1/playlists/${playlistId}/items?limit=100`, {}, organizerId);
    game.spotifyTracks = (data.items || []).map(item => item.track || item.item).filter(track => track?.uri);
  }
  const wantedTitle = normalizeText(song.title);
  const wantedArtist = normalizeText(song.artist);
  const match =
    game.spotifyTracks.find(
      track => normalizeText(track.name) === wantedTitle && normalizeText(track.artists?.[0]?.name) === wantedArtist
    ) || game.spotifyTracks.find(track => normalizeText(track.name) === wantedTitle);
  if (match) return match;
  const search = await spotifyRequest(
    `https://api.spotify.com/v1/search?q=${encodeURIComponent(`track:${song.title} artist:${song.artist}`)}&type=track&limit=1`,
    {},
    organizerId
  );
  return search.tracks?.items?.[0] || null;
}
// Un dispositiu en repòs pot no sortir a la llista o respondre 404 la primera vegada; es reintenta abans de fallar.
function deviceRetryMs() {
  const value = Number(process.env.SPOTIFY_DEVICE_RETRY_MS);
  return Number.isFinite(value) && value >= 0 ? value : 700;
}
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
function pickDevice(devices) {
  const list = devices?.devices || [];
  return list.find(item => item.is_active && !item.is_restricted) || list.find(item => !item.is_restricted) || null;
}
// Si hi ha dispositiu preferit (el triat a la partida) i és disponible, el tria; si no, cau a pickDevice i ho marca amb `fellBack`.
function resolveDevice(devices, preferredId) {
  const list = devices?.devices || [];
  const preferred = preferredId ? list.find(item => item.id === preferredId && !item.is_restricted) : null;
  if (preferred) return preferred;
  const fallback = pickDevice(devices);
  return fallback && preferredId ? { ...fallback, fellBack: true } : fallback;
}
async function findDevice(organizerId, attempts = 3, preferredId = null) {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const device = resolveDevice(await spotifyRequest('https://api.spotify.com/v1/me/player/devices', {}, organizerId), preferredId);
    if (device) return device;
    if (attempt < attempts) await sleep(deviceRetryMs());
  }
  return null;
}
// Dispositius de Spotify normalitzats per a la pantalla de control.
async function listSpotifyDevices(organizerId) {
  const data = await spotifyRequest('https://api.spotify.com/v1/me/player/devices', {}, organizerId);
  return (data?.devices || [])
    .filter(item => item.id)
    .map(item => ({
      id: item.id,
      name: item.name || 'Dispositiu',
      type: item.type || 'Unknown',
      isActive: Boolean(item.is_active),
      isRestricted: Boolean(item.is_restricted)
    }));
}
// Fa sonar uris al dispositiu; si dona 404 (dispositiu adormit), hi transfereix la reproducció i ho torna a provar.
async function playOnDevice(device, uris, organizerId, positionMs = 0) {
  const requestedPositionMs = Math.max(0, Math.floor(Number(positionMs) || 0));
  const play = async () => {
    log.debug('spotify.play_request', { deviceId: device.id, uris, positionMs: requestedPositionMs });
    const response = await spotifyRequest(
      `https://api.spotify.com/v1/me/player/play?device_id=${encodeURIComponent(device.id)}`,
      { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ uris, position_ms: requestedPositionMs }) },
      organizerId
    );
    log.debug('spotify.play_response', {
      deviceId: device.id,
      positionMs: requestedPositionMs,
      response: response || '204 No Content'
    });
    if (requestedPositionMs > 0) {
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          await seek();
          break;
        } catch (error) {
          log.warn('spotify.seek_error', {
            deviceId: device.id,
            positionMs: requestedPositionMs,
            attempt,
            status: error.status || null,
            message: error.message,
            responseBody: error.responseBody || null
          });
          if (attempt < 2) await new Promise(resolve => setTimeout(resolve, 150));
        }
      }
    }
    return response;
  };
  const seek = async () => {
    const seekUrl = `https://api.spotify.com/v1/me/player/seek?position_ms=${requestedPositionMs}&device_id=${encodeURIComponent(device.id)}`;
    log.debug('spotify.seek_request', { deviceId: device.id, positionMs: requestedPositionMs });
    const response = await spotifyRequest(seekUrl, { method: 'PUT' }, organizerId);
    log.debug('spotify.seek_response', {
      deviceId: device.id,
      positionMs: requestedPositionMs,
      response: response || '204 No Content'
    });
  };
  try {
    return await play();
  } catch (error) {
    if (error.status !== 404) throw error;
    await spotifyRequest(
      'https://api.spotify.com/v1/me/player',
      { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ device_ids: [device.id], play: false }) },
      organizerId
    );
    await sleep(deviceRetryMs());
    return play();
  }
}
async function playSpotifySong(game, song, organizerId, { positionMs = 0 } = {}) {
  const track = await spotifyTrackForSong(game, song, organizerId);
  if (!track?.uri) throw new Error(`No s’ha trobat “${song.title}” a Spotify`);
  const device = await findDevice(organizerId, 3, game.deviceId);
  if (!device)
    throw new Error('Obre Spotify en un mòbil, ordinador o altaveu i inicia una cançó perquè aparegui com a dispositiu disponible');
  await playOnDevice(device, [track.uri], organizerId, positionMs);
  return {
    deviceFallback: Boolean(device.fellBack),
    uri: track.uri,
    spotifyTitle: track.name,
    durationMs: track.duration_ms || song.durationMs || null,
    image: track.album?.images?.[0]?.url || null,
    year: String(track.album?.release_date || song.year || '').slice(0, 4) || null
  };
}
// Fa sonar una cançó per ID, URI o URL sense partida (previsualització a Settings); null si el codi no és vàlid.
async function playSpotifyTrackById(input, organizerId) {
  const id = spotifyTrackId(input);
  if (!id) return null;
  const device = await findDevice(organizerId, 3);
  if (!device)
    throw Object.assign(
      new Error('Obre Spotify en un mòbil, ordinador o altaveu i inicia una cançó perquè aparegui com a dispositiu disponible'),
      { code: 'spotify_no_device', status: 409 }
    );
  await playOnDevice(device, [`spotify:track:${id}`], organizerId, 0);
  return { spotifyId: id, deviceName: device.name || null };
}
async function syncSpotifyPlaylist(playlist, organizerId) {
  const playlistId = spotifyPlaylistId(playlist.spotifyUrl);
  if (!playlistId) throw new Error('La playlist no té una URL de Spotify vàlida');
  const uris = [];
  const missing = [];
  for (const song of playlist.songs) {
    const search = await spotifyRequest(
      `https://api.spotify.com/v1/search?q=${encodeURIComponent(`track:${song.title} artist:${song.artist}`)}&type=track&limit=5`,
      {},
      organizerId
    );
    const tracks = search.tracks?.items || [];
    const wantedTitle = normalizeText(song.title);
    const wantedArtist = normalizeText(song.artist);
    const match =
      tracks.find(track => normalizeText(track.name) === wantedTitle && normalizeText(track.artists?.[0]?.name) === wantedArtist) ||
      tracks.find(track => normalizeText(track.name) === wantedTitle) ||
      tracks[0];
    if (!match?.uri) missing.push(`${song.number}. ${song.title}`);
    else uris.push(match.uri);
  }
  if (missing.length) throw new Error(`No s’han trobat ${missing.length} cançons: ${missing.join(', ')}`);
  await spotifyRequest(
    `https://api.spotify.com/v1/playlists/${playlistId}/items`,
    { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ uris }) },
    organizerId
  );
  return { playlistId, count: uris.length };
}
// Cançó de Spotify normalitzada per al Karaoke.
function karaokeTrack(track) {
  return {
    id: track.id,
    uri: track.uri,
    title: String(track.name || '').trim(),
    artist: String(track.artists?.[0]?.name || '').trim(),
    durationMs: track.duration_ms || null,
    image: (track.album?.images?.[1] || track.album?.images?.[0])?.url || null,
    year: String(track.album?.release_date || '').slice(0, 4) || null
  };
}
// Cerca de cançons (només candidats, sense lletra); retorna fins a 10 resultats.
async function searchSpotifyTracks(query, organizerId) {
  const data = await spotifyRequest(
    `https://api.spotify.com/v1/search?q=${encodeURIComponent(String(query || '').trim())}&type=track&limit=10`,
    {},
    organizerId
  );
  return (data.tracks?.items || []).filter(track => track?.uri && track.id && !track.is_local && track.name).map(karaokeTrack);
}
// Una cançó per id (per no fiar-se de les dades que envia el client); null si no existeix.
async function getSpotifyTrack(trackId, organizerId) {
  const id = String(trackId || '').trim();
  if (!/^[A-Za-z0-9]{10,30}$/.test(id)) return null;
  try {
    const track = await spotifyRequest(`https://api.spotify.com/v1/tracks/${id}`, {}, organizerId);
    return track?.uri ? karaokeTrack(track) : null;
  } catch (error) {
    if (error.status === 404 || error.status === 400) return null;
    throw error;
  }
}

// Dades completes d'una cançó per al catàleg BSO (àlbum i popularitat inclosos); null si no existeix.
async function getSpotifyTrackDetails(trackId, organizerId) {
  const id = spotifyTrackId(trackId);
  if (!id) return null;
  try {
    const track = await spotifyRequest(`https://api.spotify.com/v1/tracks/${id}`, {}, organizerId);
    if (!track?.id) return null;
    return {
      ...karaokeTrack(track),
      albumTitle: String(track.album?.name || '').trim() || null,
      popularity: Number.isInteger(track.popularity) ? track.popularity : null
    };
  } catch (error) {
    if (error.status === 404 || error.status === 400) return null;
    throw error;
  }
}

async function playerCommand(path, organizerId, attempts = 1, preferredId = null) {
  const device = await findDevice(organizerId, attempts, preferredId);
  if (!device)
    throw Object.assign(new Error('Obre Spotify en un dispositiu actiu abans de continuar'), { code: 'spotify_no_device', status: 409 });
  await spotifyRequest(
    `https://api.spotify.com/v1/me/player/${path}?device_id=${encodeURIComponent(device.id)}`,
    { method: 'PUT' },
    organizerId
  );
  return { deviceFallback: Boolean(device.fellBack) };
}
// Posició real de la reproducció: { uri, progressMs, isPlaying } o null si no hi ha res sonant.
async function spotifyPlaybackProgress(organizerId) {
  const data = await spotifyRequest('https://api.spotify.com/v1/me/player', {}, organizerId);
  if (!data?.item || typeof data.progress_ms !== 'number') return null;
  return { uri: data.item.uri, progressMs: data.progress_ms, isPlaying: Boolean(data.is_playing) };
}
async function pauseSpotify(organizerId, deviceId = null) {
  return playerCommand('pause', organizerId, 1, deviceId);
}
async function resumeSpotify(organizerId, deviceId = null) {
  return playerCommand('play', organizerId, 3, deviceId);
}

async function spotifyCallback(req, res, url) {
  let state;
  try {
    state = credentialsStore.consumeOAuthState(url.searchParams.get('state'));
  } catch (error) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(error.message);
    return;
  }
  const returnTo = state.returnTo;
  const back = query => {
    res.writeHead(302, { Location: `${returnTo}${returnTo.includes('?') ? '&' : '?'}${query}` });
    res.end();
  };
  const error = url.searchParams.get('error');
  if (error) return back(`spotify_error=${encodeURIComponent(error)}`);
  try {
    const credentials = await credentialsStore.getCredentials(state.ownerId);
    if (!credentials) return back(`spotify_error=${encodeURIComponent('spotify_not_configured')}`);
    const token = await spotifyTokenRequest(
      { grant_type: 'authorization_code', code: url.searchParams.get('code'), redirect_uri: spotifyRedirectUri() },
      credentials
    );
    if (!token.refresh_token) throw new Error('Spotify no ha retornat cap refresh token');
    const profileResponse = await fetch('https://api.spotify.com/v1/me', { headers: { Authorization: `Bearer ${token.access_token}` } });
    const profile = profileResponse.ok ? await profileResponse.json() : {};
    await credentialsStore.saveConnection(state.ownerId, token.refresh_token, {
      spotifyUserId: profile.id || null,
      scopes: spotifyScopes.split(' ')
    });
    accessTokens.set(state.ownerId, { accessToken: token.access_token, expiresAt: Date.now() + Number(token.expires_in || 3600) * 1000 });
    back('spotify_connected=1');
  } catch (failure) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(failure.message);
  }
}

module.exports = {
  sampleSongs,
  spotifyPlaylistId,
  spotifyTokenRequest,
  validateSpotifyCredentials,
  loadSpotifyPlaylist,
  listSpotifyPlaylists,
  playSpotifySong,
  listSpotifyDevices,
  searchSpotifyTracks,
  getSpotifyTrack,
  getSpotifyTrackDetails,
  playSpotifyTrackById,
  spotifyTrackId,
  syncSpotifyPlaylist,
  pauseSpotify,
  resumeSpotify,
  spotifyPlaybackProgress,
  spotifyCallback
};
