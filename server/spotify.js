const { port, supabase, supabaseConfigured, importedPlaylists } = require('./db/supabase');
const { spotifyScopes } = require('./auth/organizer-auth');
const { minimumPlaylistSongs, maximumPlaylistSongs } = require('./config');
const { encrypt, decrypt, signState, verifyState } = require('./spotify-secrets');

const accessTokens = new Map();
function spotifyRedirectUri() { return process.env.SPOTIFY_REDIRECT_URI || `http://127.0.0.1:${port}/api/spotify/callback`; }
function spotifyPlaylistId(url) { const value = String(url || '').trim(); return value.match(/open\.spotify\.com\/(?:intl-[^/]+\/)?playlist\/([A-Za-z0-9]+)/)?.[1] || value.match(/^spotify:playlist:([A-Za-z0-9]+)$/)?.[1] || value.match(/^([A-Za-z0-9]{10,})$/)?.[1] || null; }
function normalizeText(value) { return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
function spotifyOAuthState(organizerId, returnTo) { return signState({ organizerId, returnTo: returnTo.startsWith('/') ? returnTo : '/' }); }

async function spotifyTokenRequest(params, credentials) { if (!credentials?.clientId || !credentials?.clientSecret) throw new Error('Configura primer les credencials de Spotify'); const basic = Buffer.from(`${credentials.clientId}:${credentials.clientSecret}`).toString('base64'); const response = await fetch('https://accounts.spotify.com/api/token', { method: 'POST', headers: { Authorization: `Basic ${basic}`, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(params) }); const raw = await response.text(); let data; try { data = raw ? JSON.parse(raw) : {}; } catch { throw new Error(`Spotify ha retornat una resposta inesperada (${response.status})`); } if (!response.ok) { const error = new Error(data.error_description || 'No s’ha pogut autenticar amb Spotify'); error.spotifyError = data.error; throw error; } return data; }
function credentialsError(message, status = 400) { const error = new Error(message); error.status = status; return error; }
// Credencials de l'organitzador amb el secret desxifrat; només per al backend.
async function spotifyCredentials(organizerId) {
  if (!organizerId || !supabaseConfigured) return null;
  const result = await supabase.from('spotify_credentials').select('client_id, client_secret_encrypted').eq('organizer_id', organizerId).maybeSingle();
  if (result.error) throw result.error;
  if (!result.data) return null;
  try { return { clientId: result.data.client_id, clientSecret: decrypt(result.data.client_secret_encrypted) }; }
  catch (error) { if (String(error.message).startsWith('Falta ')) throw credentialsError(error.message, 500); throw credentialsError('No s’han pogut llegir les credencials de Spotify guardades. Torna-les a introduir.', 409); }
}
async function validateSpotifyCredentials(credentials) {
  try { await spotifyTokenRequest({ grant_type: 'client_credentials' }, credentials); }
  catch (error) { if (error.spotifyError === 'invalid_client' || error.spotifyError === 'invalid_request') throw credentialsError('Spotify no accepta aquest Client ID i Client Secret. Comprova que els has copiat bé.'); throw credentialsError(`No s’han pogut validar les credencials amb Spotify: ${error.message}`, 502); }
}
async function saveSpotifyCredentials(organizerId, input = {}) {
  if (!organizerId || !supabaseConfigured) throw credentialsError('Cal iniciar sessió com a organitzador', 401);
  const clientId = String(input.clientId || '').trim();
  const clientSecret = String(input.clientSecret || '').trim();
  if (!clientId) throw credentialsError('Falta el Client ID de Spotify');
  const existing = await supabase.from('spotify_credentials').select('client_id').eq('organizer_id', organizerId).maybeSingle();
  if (existing.error) throw existing.error;
  const sameClient = existing.data?.client_id === clientId;
  if (!clientSecret) {
    if (sameClient) return { configured: true, clientId };
    throw credentialsError('Falta el Client Secret de Spotify');
  }
  await validateSpotifyCredentials({ clientId, clientSecret });
  let encrypted;
  try { encrypted = encrypt(clientSecret); } catch (error) { throw credentialsError(error.message, 500); }
  const saved = await supabase.from('spotify_credentials').upsert({ organizer_id: organizerId, client_id: clientId, client_secret_encrypted: encrypted, updated_at: new Date().toISOString() }, { onConflict: 'organizer_id' });
  if (saved.error) throw saved.error;
  if (existing.data && !sameClient) await dropSpotifyConnection(organizerId);
  return { configured: true, clientId };
}
async function dropSpotifyConnection(organizerId) {
  accessTokens.delete(organizerId);
  const removed = await supabase.from('spotify_connections').delete().eq('organizer_id', organizerId);
  if (removed.error) throw removed.error;
}
async function deleteSpotifyCredentials(organizerId) {
  if (!organizerId || !supabaseConfigured) throw credentialsError('Cal iniciar sessió com a organitzador', 401);
  const removed = await supabase.from('spotify_credentials').delete().eq('organizer_id', organizerId);
  if (removed.error) throw removed.error;
  await dropSpotifyConnection(organizerId);
  return { configured: false };
}
async function spotifyStatus(organizerId) { const status = { configured: false, authenticated: false, redirectUri: spotifyRedirectUri(), clientId: null }; if (!organizerId || !supabaseConfigured) return status; const [credentials, connection] = await Promise.all([supabase.from('spotify_credentials').select('client_id').eq('organizer_id', organizerId).maybeSingle(), supabase.from('spotify_connections').select('organizer_id').eq('organizer_id', organizerId).maybeSingle()]); if (credentials.error) throw credentials.error; if (connection.error) throw connection.error; return { ...status, configured: Boolean(credentials.data), clientId: credentials.data?.client_id || null, authenticated: Boolean(connection.data) }; }
async function spotifyAccessToken(organizerId) { if (!organizerId) throw new Error('Cal iniciar sessió com a organitzador'); const cached = accessTokens.get(organizerId); if (cached && Date.now() < cached.expiresAt - 60000) return cached.accessToken; const credentials = await spotifyCredentials(organizerId); if (!credentials) throw new Error('Configura primer les credencials de Spotify'); const connection = await supabase.from('spotify_connections').select('*').eq('organizer_id', organizerId).maybeSingle(); if (connection.error) throw connection.error; if (!connection.data) throw new Error('Connecta primer el compte de Spotify'); const refreshToken = decrypt(connection.data.refresh_token_encrypted); const token = await spotifyTokenRequest({ grant_type: 'refresh_token', refresh_token: refreshToken }, credentials); const nextRefreshToken = token.refresh_token || refreshToken; accessTokens.set(organizerId, { accessToken: token.access_token, expiresAt: Date.now() + Number(token.expires_in || 3600) * 1000 }); if (token.refresh_token) { const updated = await supabase.from('spotify_connections').update({ refresh_token_encrypted: encrypt(nextRefreshToken), updated_at: new Date().toISOString() }).eq('organizer_id', organizerId); if (updated.error) throw updated.error; } return token.access_token; }
function spotifyError(message, status) { const error = new Error(message); error.status = status; return error; }
async function spotifyRequest(url, options = {}, organizerId, retry = true) { const token = await spotifyAccessToken(organizerId); const response = await fetch(url, { ...options, headers: { ...(options.headers || {}), Authorization: `Bearer ${token}` } }); if (response.status === 401 && retry) { accessTokens.delete(organizerId); return spotifyRequest(url, options, organizerId, false); } if (!response.ok) { let detail = ''; try { detail = (await response.json()).error?.message || ''; } catch {} if (response.status === 404) throw spotifyError('No hi ha cap dispositiu Spotify actiu per reproduir la cançó', 404); if (response.status === 403) throw spotifyError('Spotify ha rebutjat la reproducció. Obre Spotify, inicia una cançó en un dispositiu actiu i comprova que aquest usuari està autoritzat a l’app de Spotify.', 403); throw spotifyError(detail || `Spotify ha retornat l’error ${response.status}`, response.status); } if (response.status === 204 || (options.method === 'PUT' && /\/me\/player\/(pause|play)$/.test(new URL(url).pathname))) return null; const raw = await response.text(); try { return raw ? JSON.parse(raw) : {}; } catch { throw new Error(`Resposta invàlida de Spotify a ${new URL(url).pathname}`); } }

async function loadSpotifyPlaylist(url, organizerId) { const playlistId = spotifyPlaylistId(url); if (!playlistId) throw new Error('Introdueix una URL de playlist de Spotify vàlida'); const metadata = await spotifyRequest(`https://api.spotify.com/v1/playlists/${playlistId}`, {}, organizerId); const songs = []; let next = `https://api.spotify.com/v1/playlists/${playlistId}/items?limit=50`; while (next) { const page = await spotifyRequest(next, {}, organizerId); for (const entry of page.items || []) { const track = entry.item || entry.track; if (!track?.uri || track.is_local || !track.name) continue; songs.push({ number: songs.length + 1, title: String(track.name).trim(), artist: String(track.artists?.[0]?.name || '').trim(), year: String(track.album?.release_date || '').slice(0, 4) || null, uri: track.uri, spotifyId: track.id || null, durationMs: track.duration_ms || null }); } next = page.next || null; } const uniqueSongs = songs.filter((song, index, list) => list.findIndex(item => item.uri === song.uri) === index).map((song, index) => ({ ...song, number: index + 1 })); if (uniqueSongs.length < minimumPlaylistSongs() || uniqueSongs.length > maximumPlaylistSongs()) throw new Error(`La playlist ha de tenir entre ${minimumPlaylistSongs()} i ${maximumPlaylistSongs()} cançons disponibles (n’hi ha ${uniqueSongs.length})`); const playlist = { id: `spotify-${playlistId}`, file: null, name: String(metadata.name || `Playlist ${playlistId}`), description: String(metadata.description || 'Playlist carregada des de Spotify'), spotifyUrl: `https://open.spotify.com/playlist/${playlistId}`, songCount: uniqueSongs.length, songs: uniqueSongs }; importedPlaylists.set(playlist.id, playlist); return playlist; }
async function listSpotifyPlaylists(organizerId) { const playlists = []; let next = 'https://api.spotify.com/v1/me/playlists?limit=50'; while (next) { const page = await spotifyRequest(next, {}, organizerId); for (const item of page.items || []) { const songCount = Number(item.items?.total ?? item.tracks?.total ?? 0); if (songCount < minimumPlaylistSongs() || songCount > maximumPlaylistSongs()) continue; playlists.push({ id: `spotify-${item.id}`, name: String(item.name || 'Playlist'), description: String(item.description || 'Playlist de Spotify'), spotifyUrl: item.external_urls?.spotify || `https://open.spotify.com/playlist/${item.id}`, songCount, songs: [] }); } next = page.next || null; } return playlists; }
async function spotifyTrackForSong(game, song, organizerId) { if (song.uri) return { uri: song.uri, name: song.title, artists: [{ name: song.artist }], album: { images: [] } }; const playlistId = spotifyPlaylistId(game.playlist.spotifyUrl); if (!playlistId) throw new Error('La playlist no té una URL de Spotify vàlida'); if (!game.spotifyTracks) { const data = await spotifyRequest(`https://api.spotify.com/v1/playlists/${playlistId}/items?limit=100`, {}, organizerId); game.spotifyTracks = (data.items || []).map(item => item.track || item.item).filter(track => track?.uri); } const wantedTitle = normalizeText(song.title); const wantedArtist = normalizeText(song.artist); const match = game.spotifyTracks.find(track => normalizeText(track.name) === wantedTitle && normalizeText(track.artists?.[0]?.name) === wantedArtist) || game.spotifyTracks.find(track => normalizeText(track.name) === wantedTitle); if (match) return match; const search = await spotifyRequest(`https://api.spotify.com/v1/search?q=${encodeURIComponent(`track:${song.title} artist:${song.artist}`)}&type=track&limit=1`, {}, organizerId); return search.tracks?.items?.[0] || null; }
// Un dispositiu en repòs pot no sortir a la llista o respondre 404 la primera vegada; es reintenta abans de fallar.
function deviceRetryMs() { const value = Number(process.env.SPOTIFY_DEVICE_RETRY_MS); return Number.isFinite(value) && value >= 0 ? value : 700; }
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
function pickDevice(devices) { const list = devices?.devices || []; return list.find(item => item.is_active && !item.is_restricted) || list.find(item => !item.is_restricted) || null; }
async function findDevice(organizerId, attempts = 3) {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const device = pickDevice(await spotifyRequest('https://api.spotify.com/v1/me/player/devices', {}, organizerId));
    if (device) return device;
    if (attempt < attempts) await sleep(deviceRetryMs());
  }
  return null;
}
// Fa sonar uris al dispositiu; si dona 404 (dispositiu adormit), hi transfereix la reproducció i ho torna a provar.
async function playOnDevice(device, uris, organizerId) {
  const play = () => spotifyRequest(`https://api.spotify.com/v1/me/player/play?device_id=${encodeURIComponent(device.id)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ uris, position_ms: 0 }) }, organizerId);
  try { return await play(); }
  catch (error) {
    if (error.status !== 404) throw error;
    await spotifyRequest('https://api.spotify.com/v1/me/player', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ device_ids: [device.id], play: false }) }, organizerId);
    await sleep(deviceRetryMs());
    return play();
  }
}
async function playSpotifySong(game, song, organizerId) { const track = await spotifyTrackForSong(game, song, organizerId); if (!track?.uri) throw new Error(`No s’ha trobat “${song.title}” a Spotify`); const device = await findDevice(organizerId); if (!device) throw new Error('Obre Spotify en un mòbil, ordinador o altaveu i inicia una cançó perquè aparegui com a dispositiu disponible'); await playOnDevice(device, [track.uri], organizerId); return { uri: track.uri, spotifyTitle: track.name, durationMs: track.duration_ms || song.durationMs || null, image: track.album?.images?.[0]?.url || null, year: String(track.album?.release_date || song.year || '').slice(0, 4) || null }; }
async function syncSpotifyPlaylist(playlist, organizerId) { const playlistId = spotifyPlaylistId(playlist.spotifyUrl); if (!playlistId) throw new Error('La playlist no té una URL de Spotify vàlida'); const uris = []; const missing = []; for (const song of playlist.songs) { const search = await spotifyRequest(`https://api.spotify.com/v1/search?q=${encodeURIComponent(`track:${song.title} artist:${song.artist}`)}&type=track&limit=5`, {}, organizerId); const tracks = search.tracks?.items || []; const wantedTitle = normalizeText(song.title); const wantedArtist = normalizeText(song.artist); const match = tracks.find(track => normalizeText(track.name) === wantedTitle && normalizeText(track.artists?.[0]?.name) === wantedArtist) || tracks.find(track => normalizeText(track.name) === wantedTitle) || tracks[0]; if (!match?.uri) missing.push(`${song.number}. ${song.title}`); else uris.push(match.uri); } if (missing.length) throw new Error(`No s’han trobat ${missing.length} cançons: ${missing.join(', ')}`); await spotifyRequest(`https://api.spotify.com/v1/playlists/${playlistId}/items`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ uris }) }, organizerId); return { playlistId, count: uris.length }; }
async function playerCommand(path, organizerId, attempts = 1) { const device = await findDevice(organizerId, attempts); if (!device) throw new Error('Obre Spotify en un dispositiu actiu abans de continuar'); await spotifyRequest(`https://api.spotify.com/v1/me/player/${path}?device_id=${encodeURIComponent(device.id)}`, { method: 'PUT' }, organizerId); }
// Posició real de la reproducció: { uri, progressMs, isPlaying } o null si no hi ha res sonant.
async function spotifyPlaybackProgress(organizerId) { const data = await spotifyRequest('https://api.spotify.com/v1/me/player', {}, organizerId); if (!data?.item || typeof data.progress_ms !== 'number') return null; return { uri: data.item.uri, progressMs: data.progress_ms, isPlaying: Boolean(data.is_playing) }; }
async function pauseSpotify(organizerId) { return playerCommand('pause', organizerId); }
async function resumeSpotify(organizerId) { return playerCommand('play', organizerId, 3); }

async function spotifyCallback(req, res, url) { let state; try { state = verifyState(url.searchParams.get('state')); } catch (error) { res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end(error.message); return; } const returnTo = state.returnTo || '/'; const error = url.searchParams.get('error'); if (error) { res.writeHead(302, { Location: `${returnTo}${returnTo.includes('?') ? '&' : '?'}spotify_error=${encodeURIComponent(error)}` }); res.end(); return; } try { const credentials = await spotifyCredentials(state.organizerId); if (!credentials) { res.writeHead(302, { Location: `${returnTo}${returnTo.includes('?') ? '&' : '?'}spotify_error=${encodeURIComponent('spotify_not_configured')}` }); res.end(); return; } const token = await spotifyTokenRequest({ grant_type: 'authorization_code', code: url.searchParams.get('code'), redirect_uri: spotifyRedirectUri() }, credentials); if (!token.refresh_token) throw new Error('Spotify no ha retornat cap refresh token'); const profileResponse = await fetch('https://api.spotify.com/v1/me', { headers: { Authorization: `Bearer ${token.access_token}` } }); const profile = profileResponse.ok ? await profileResponse.json() : {}; const connection = await supabase.from('spotify_connections').upsert({ organizer_id: state.organizerId, spotify_user_id: profile.id || null, refresh_token_encrypted: encrypt(token.refresh_token), scopes: spotifyScopes.split(' '), connected_at: new Date().toISOString(), updated_at: new Date().toISOString() }, { onConflict: 'organizer_id' }); if (connection.error) throw connection.error; accessTokens.set(state.organizerId, { accessToken: token.access_token, expiresAt: Date.now() + Number(token.expires_in || 3600) * 1000 }); res.writeHead(302, { Location: `${returnTo}${returnTo.includes('?') ? '&' : '?'}spotify_connected=1` }); res.end(); } catch (error) { res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end(error.message); } }

module.exports = { spotifyRedirectUri, spotifyCredentials, saveSpotifyCredentials, deleteSpotifyCredentials, spotifyStatus, spotifyPlaylistId, spotifyTokenRequest, loadSpotifyPlaylist, listSpotifyPlaylists, playSpotifySong, syncSpotifyPlaylist, pauseSpotify, resumeSpotify, spotifyPlaybackProgress, spotifyCallback, spotifyScopes, spotifyOAuthState };
