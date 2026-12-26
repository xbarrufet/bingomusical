const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');

function loadEnvFile() {
  const envPath = ['.env', 'config.env'].map(file => path.join(__dirname, file)).find(file => fs.existsSync(file));
  if (!envPath) return;
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match || match[1] in process.env) continue;
    process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}

loadEnvFile();

const port = Number(process.env.PORT || 3000);
const publicDir = path.join(__dirname, 'public');
const games = new Map();
const importedPlaylists = new Map();
const spotifyAuth = { accessToken: null, refreshToken: null, expiresAt: 0, state: null, returnTo: '/' };
const spotifyScopes = 'streaming user-read-playback-state user-modify-playback-state playlist-read-private playlist-read-collaborative playlist-modify-public playlist-modify-private';

const playlistsDir = path.join(publicDir, 'playlists');

function readPlaylists() {
  return fs.readdirSync(playlistsDir)
    .filter(file => file.endsWith('.json'))
    .map(file => {
      const source = JSON.parse(fs.readFileSync(path.join(playlistsDir, file), 'utf8'));
      const songs = Array.isArray(source.temes) ? source.temes.map((song, index) => ({
        number: song.numero ?? index + 1,
        title: String(song.cancion || song.titol || song.title || '').trim(),
        artist: String(song.autor || song.artista || song.artist || '').trim()
      })).filter(song => song.title) : [];
      return {
        id: file.replace(/\.json$/, ''),
        file,
        name: String(source.nom || file.replace(/\.json$/, '')),
        description: String(source.descripcio || source.descr9ipcio || source.description || ''),
        spotifyUrl: String(source.playList || source.playlist || source.spotifyUrl || ''),
        songCount: songs.length,
        songs
      };
    });
}

function allPlaylists() {
  return [...readPlaylists(), ...importedPlaylists.values()];
}

function playlistSummary(playlist) {
  const { songs, ...summary } = playlist;
  return summary;
}

function spotifyRedirectUri() {
  return process.env.SPOTIFY_REDIRECT_URI || `http://127.0.0.1:${port}/callback`;
}

function spotifyConfigured() {
  return Boolean(process.env.SPOTIFY_CLIENT_ID && process.env.SPOTIFY_CLIENT_SECRET);
}

function spotifyStatus() {
  return { configured: spotifyConfigured(), authenticated: Boolean(spotifyAuth.refreshToken || spotifyAuth.accessToken) };
}

function spotifyPlaylistId(url) {
  const value = String(url || '').trim();
  return value.match(/open\.spotify\.com\/(?:intl-[^/]+\/)?playlist\/([A-Za-z0-9]+)/)?.[1]
    || value.match(/^spotify:playlist:([A-Za-z0-9]+)/)?.[1]
    || value.match(/^([A-Za-z0-9]{10,})$/)?.[1]
    || null;
}

function normalizeText(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

async function spotifyTokenRequest(params) {
  const credentials = Buffer.from(`${process.env.SPOTIFY_CLIENT_ID}:${process.env.SPOTIFY_CLIENT_SECRET}`).toString('base64');
  const response = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { Authorization: `Basic ${credentials}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params)
  });
  const raw = await response.text();
  let data;
  try { data = raw ? JSON.parse(raw) : {}; } catch { throw new Error(`Spotify ha retornat una resposta inesperada (${response.status})`); }
  if (!response.ok) throw new Error(data.error_description || 'No s’ha pogut autenticar amb Spotify');
  return data;
}

async function spotifyAccessToken() {
  if (!spotifyConfigured()) throw new Error('Falta configurar Spotify a config.env');
  if (spotifyAuth.accessToken && Date.now() < spotifyAuth.expiresAt - 60000) return spotifyAuth.accessToken;
  if (!spotifyAuth.refreshToken) throw new Error('Connecta primer el compte de Spotify');
  const token = await spotifyTokenRequest({ grant_type: 'refresh_token', refresh_token: spotifyAuth.refreshToken });
  spotifyAuth.accessToken = token.access_token;
  spotifyAuth.expiresAt = Date.now() + Number(token.expires_in || 3600) * 1000;
  if (token.refresh_token) spotifyAuth.refreshToken = token.refresh_token;
  return spotifyAuth.accessToken;
}

async function spotifyRequest(url, options = {}, retry = true) {
  const token = await spotifyAccessToken();
  const response = await fetch(url, { ...options, headers: { ...(options.headers || {}), Authorization: `Bearer ${token}` } });
  if (response.status === 401 && retry && spotifyAuth.refreshToken) {
    spotifyAuth.accessToken = null;
    return spotifyRequest(url, options, false);
  }
  if (!response.ok) {
    let detail = '';
    try { detail = (await response.json()).error?.message || ''; } catch {}
    if (response.status === 404) throw new Error('No hi ha cap dispositiu Spotify actiu per reproduir la cançó');
    if (response.status === 403) throw new Error('Spotify ha rebutjat la reproducció. Obre Spotify, inicia una cançó en un dispositiu actiu i comprova que aquest usuari està autoritzat a l’app de Spotify.');
    throw new Error(detail || `Spotify ha retornat l’error ${response.status}`);
  }
  if (response.status === 204 || (options.method === 'PUT' && /\/me\/player\/(pause|play)$/.test(new URL(url).pathname))) return null;
  const raw = await response.text();
  try { return raw ? JSON.parse(raw) : {}; } catch { throw new Error(`Resposta invàlida de Spotify a ${new URL(url).pathname}`); }
}

async function loadSpotifyPlaylist(url) {
  const playlistId = spotifyPlaylistId(url);
  if (!playlistId) throw new Error('Introdueix una URL de playlist de Spotify vàlida');
  const metadata = await spotifyRequest(`https://api.spotify.com/v1/playlists/${playlistId}`);
  const songs = [];
  let next = `https://api.spotify.com/v1/playlists/${playlistId}/items?limit=50`;
  while (next) {
    const page = await spotifyRequest(next);
    for (const entry of page.items || []) {
      const track = entry.item || entry.track;
      if (!track?.uri || track.is_local || !track.name) continue;
      songs.push({
        number: songs.length + 1,
        title: String(track.name).trim(),
        artist: String(track.artists?.[0]?.name || '').trim(),
        uri: track.uri,
        spotifyId: track.id || null
      });
    }
    next = page.next || null;
  }
  const uniqueSongs = songs.filter((song, index, list) => list.findIndex(item => item.uri === song.uri) === index)
    .map((song, index) => ({ ...song, number: index + 1 }));
  if (uniqueSongs.length < 25) throw new Error(`La playlist ha de tenir com a mínim 25 cançons disponibles (n’hi ha ${uniqueSongs.length})`);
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
  return playlist;
}

async function spotifyTrackForSong(game, song) {
  if (song.uri) return { uri: song.uri, name: song.title, artists: [{ name: song.artist }], album: { images: [] } };
  const playlistId = spotifyPlaylistId(game.playlist.spotifyUrl);
  if (!playlistId) throw new Error('La playlist no té una URL de Spotify vàlida');
  if (!game.spotifyTracks) {
    const data = await spotifyRequest(`https://api.spotify.com/v1/playlists/${playlistId}/items?limit=100`);
    game.spotifyTracks = (data.items || []).map(item => item.track || item.item).filter(track => track?.uri);
  }
  const wantedTitle = normalizeText(song.title);
  const wantedArtist = normalizeText(song.artist);
  const match = game.spotifyTracks.find(track => normalizeText(track.name) === wantedTitle && normalizeText(track.artists?.[0]?.name) === wantedArtist)
    || game.spotifyTracks.find(track => normalizeText(track.name) === wantedTitle);
  if (match) return match;
  const query = encodeURIComponent(`track:${song.title} artist:${song.artist}`);
  const search = await spotifyRequest(`https://api.spotify.com/v1/search?q=${query}&type=track&limit=1`);
  return search.tracks?.items?.[0] || null;
}

async function playSpotifySong(game, song) {
  const track = await spotifyTrackForSong(game, song);
  if (!track?.uri) throw new Error(`No s’ha trobat “${song.title}” a Spotify`);
  const devices = await spotifyRequest('https://api.spotify.com/v1/me/player/devices');
  const device = (devices.devices || []).find(item => item.is_active && !item.is_restricted)
    || (devices.devices || []).find(item => !item.is_restricted);
  if (!device) throw new Error('Obre Spotify en un mòbil, ordinador o altaveu i inicia una cançó perquè aparegui com a dispositiu disponible');
  await spotifyRequest(`https://api.spotify.com/v1/me/player/play?device_id=${encodeURIComponent(device.id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uris: [track.uri], position_ms: 0 })
  });
  return { uri: track.uri, spotifyTitle: track.name, image: track.album?.images?.[0]?.url || null };
}

async function syncSpotifyPlaylist(playlist) {
  const playlistId = spotifyPlaylistId(playlist.spotifyUrl);
  if (!playlistId) throw new Error('La playlist no té una URL de Spotify vàlida');
  const uris = [];
  const missing = [];
  for (const song of playlist.songs) {
    const query = encodeURIComponent(`track:${song.title} artist:${song.artist}`);
    const search = await spotifyRequest(`https://api.spotify.com/v1/search?q=${query}&type=track&limit=5`);
    const tracks = search.tracks?.items || [];
    const wantedTitle = normalizeText(song.title);
    const wantedArtist = normalizeText(song.artist);
    const match = tracks.find(track => normalizeText(track.name) === wantedTitle && normalizeText(track.artists?.[0]?.name) === wantedArtist)
      || tracks.find(track => normalizeText(track.name) === wantedTitle)
      || tracks[0];
    if (!match?.uri) missing.push(`${song.numero}. ${song.title}`);
    else uris.push(match.uri);
  }
  if (missing.length) throw new Error(`No s’han trobat ${missing.length} cançons: ${missing.join(', ')}`);
  await spotifyRequest(`https://api.spotify.com/v1/playlists/${playlistId}/items`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uris })
  });
  return { playlistId, count: uris.length };
}

async function pauseSpotify() {
  const devices = await spotifyRequest('https://api.spotify.com/v1/me/player/devices');
  const device = (devices.devices || []).find(item => item.is_active && !item.is_restricted)
    || (devices.devices || []).find(item => !item.is_restricted);
  if (!device) throw new Error('Obre Spotify en un dispositiu actiu abans de pausar');
  await spotifyRequest(`https://api.spotify.com/v1/me/player/pause?device_id=${encodeURIComponent(device.id)}`, { method: 'PUT' });
}

async function resumeSpotify() {
  const devices = await spotifyRequest('https://api.spotify.com/v1/me/player/devices');
  const device = (devices.devices || []).find(item => item.is_active && !item.is_restricted)
    || (devices.devices || []).find(item => !item.is_restricted);
  if (!device) throw new Error('Obre Spotify en un dispositiu actiu abans de reprendre');
  await spotifyRequest(`https://api.spotify.com/v1/me/player/play?device_id=${encodeURIComponent(device.id)}`, { method: 'PUT' });
}

async function spotifyCallback(req, res, url) {
  const returnTo = spotifyAuth.returnTo || '/';
  if (url.searchParams.get('state') !== spotifyAuth.state) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Estat OAuth invàlid'); return;
  }
  const error = url.searchParams.get('error');
  if (error) { res.writeHead(302, { Location: `${returnTo}${returnTo.includes('?') ? '&' : '?'}spotify_error=${encodeURIComponent(error)}` }); res.end(); return; }
  try {
    const token = await spotifyTokenRequest({ grant_type: 'authorization_code', code: url.searchParams.get('code'), redirect_uri: spotifyRedirectUri() });
    spotifyAuth.accessToken = token.access_token;
    spotifyAuth.refreshToken = token.refresh_token;
    spotifyAuth.expiresAt = Date.now() + Number(token.expires_in || 3600) * 1000;
    res.writeHead(302, { Location: returnTo }); res.end();
  } catch (error) { res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end(error.message); }
}

function send(res, status, data, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...headers });
  res.end(JSON.stringify(data));
}

function body(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', chunk => raw += chunk);
    req.on('end', () => {
      try { resolve(raw ? JSON.parse(raw) : {}); } catch { reject(new Error('JSON invàlid')); }
    });
  });
}

function publicGame(game, audience = 'admin') {
  const drawn = audience === 'player'
    ? game.drawn.map(() => ({}))
    : audience === 'screen'
      ? game.drawn.map(song => song.revealed ? song : {})
      : game.drawn;
  return { id: game.id, playlist: playlistSummary(game.playlist), cardFields: game.cardFields, maxSongs: game.maxSongs, players: game.players, drawn, paused: game.paused, revealed: game.revealed, status: game.status, createdAt: game.createdAt };
}

function cardPattern() {
  const columnCounts = Array(9).fill(1);
  [...Array(9).keys()].sort(() => Math.random() - 0.5).slice(0, 6).forEach(column => columnCounts[column]++);
  const slots = columnCounts.flatMap((count, column) => Array(count).fill(column));
  for (let attempt = 0; attempt < 1000; attempt++) {
    const shuffled = [...slots].sort(() => Math.random() - 0.5);
    const rows = [shuffled.slice(0, 5), shuffled.slice(5, 10), shuffled.slice(10, 15)];
    if (rows.every(row => new Set(row).size === 5)) return rows;
  }
  return [[0, 1, 2, 3, 4], [0, 1, 5, 6, 7], [2, 3, 4, 5, 8]];
}

function createCard(game, playerId) {
  const rows = cardPattern();
  const songByPosition = new Map();
  const positions = rows.flatMap((columns, row) => columns.map(column => `${row}-${column}`));
  const selectedSongs = [...game.playlist.songs].sort(() => Math.random() - 0.5).slice(0, positions.length);
  selectedSongs.forEach((song, index) => songByPosition.set(positions[index], song));
  const cells = [];
  for (let row = 0; row < 3; row++) {
    for (let column = 0; column < 9; column++) {
      const song = songByPosition.get(`${row}-${column}`);
      cells.push(song
        ? { id: `${playerId}-${row}-${column}`, row, column, number: song.number, title: song.title, artist: song.artist, marked: false }
        : { id: `${playerId}-${row}-${column}`, row, column, empty: true, marked: false });
    }
  }
  return { playerId, rows: 3, columns: 9, cells };
}

function localIp() {
  const interfaces = os.networkInterfaces();
  for (const entries of Object.values(interfaces)) {
    for (const entry of entries || []) {
      if (entry.family === 'IPv4' && !entry.internal) return entry.address;
    }
  }
  return '127.0.0.1';
}

async function api(req, res, url) {
  const segments = url.pathname.split('/').filter(Boolean);
  if (segments[0] !== 'api') return false;

  if (req.method === 'GET' && segments[1] === 'network') {
    return send(res, 200, { ip: localIp(), origin: `http://${localIp()}:${port}` });
  }

  if (req.method === 'GET' && segments[1] === 'spotify' && segments[2] === 'status') {
    return send(res, 200, spotifyStatus());
  }

  if (req.method === 'GET' && segments[1] === 'spotify' && segments[2] === 'login') {
    if (!spotifyConfigured()) return send(res, 503, { error: 'Falta configurar SPOTIFY_CLIENT_ID i SPOTIFY_CLIENT_SECRET a config.env' });
    const returnTo = url.searchParams.get('returnTo') || '/';
    spotifyAuth.state = crypto.randomBytes(16).toString('hex');
    spotifyAuth.returnTo = returnTo.startsWith('/') ? returnTo : '/';
    const query = new URLSearchParams({ client_id: process.env.SPOTIFY_CLIENT_ID, response_type: 'code', redirect_uri: spotifyRedirectUri(), scope: spotifyScopes, state: spotifyAuth.state, show_dialog: 'true' });
    res.writeHead(302, { Location: `https://accounts.spotify.com/authorize?${query}` }); res.end(); return true;
  }

  if (req.method === 'POST' && segments[1] === 'spotify' && segments[2] === 'sync-playlist') {
    const data = await body(req);
    const playlist = allPlaylists().find(item => item.id === String(data.playlistId || ''));
    if (!playlist) return send(res, 400, { error: 'Playlist no trobada' });
    return send(res, 200, await syncSpotifyPlaylist(playlist));
  }

  if (req.method === 'GET' && segments[1] === 'playlists' && segments.length === 2) {
    return send(res, 200, allPlaylists().map(playlistSummary));
  }

  if (req.method === 'POST' && segments[1] === 'playlists' && segments[2] === 'import') {
    if (!spotifyAuth.accessToken && !spotifyAuth.refreshToken) return send(res, 401, { error: 'Connecta primer el compte de Spotify', code: 'spotify_auth_required' });
    const data = await body(req);
    const playlist = await loadSpotifyPlaylist(data.url);
    return send(res, 201, playlistSummary(playlist));
  }

  if (req.method === 'POST' && segments[1] === 'games' && segments.length === 2) {
    const data = await body(req);
    const playlist = allPlaylists().find(item => item.id === String(data.playlistId || ''));
    if (!playlist) return send(res, 400, { error: 'Selecciona una playlist vàlida' });
    if (playlist.songs.length < 25) return send(res, 400, { error: 'La playlist ha de tenir com a mínim 25 temes' });
    const id = crypto.randomBytes(3).toString('hex').toUpperCase();
    const requestedNames = Array.isArray(data.players) ? data.players : [];
    const players = requestedNames.map(name => String(name).trim()).filter(Boolean).slice(0, 40);
    if (!players.length) return send(res, 400, { error: 'Afegeix com a mínim un jugador' });
    const requestedFields = Array.isArray(data.cardFields) ? data.cardFields : ['number', 'title', 'artist'];
    const cardFields = ['number', 'title', 'artist'].filter(field => requestedFields.includes(field));
    if (!cardFields.length) return send(res, 400, { error: 'Selecciona com a mínim un camp del cartró' });
    const game = { id, playlist, cardFields, maxSongs: playlist.songs.length, status: 'lobby', drawn: [], paused: false, revealed: false, createdAt: Date.now(), players: players.map((name, i) => ({ id: `p${i + 1}`, name, connected: false, card: null })) };
    games.set(id, game);
    return send(res, 201, publicGame(game));
  }

  if (segments[1] === 'games' && segments[2]) {
    const game = games.get(segments[2].toUpperCase());
    if (!game) return send(res, 404, { error: 'Partida no trobada' });

    if (req.method === 'GET' && segments.length === 3) return send(res, 200, publicGame(game, url.searchParams.get('view') || 'admin'));
    if (req.method === 'POST' && segments[3] === 'join') {
      const data = await body(req);
      const player = game.players.find(p => p.id === data.playerId) || game.players.find(p => p.name.toLowerCase() === String(data.name || '').toLowerCase());
      if (!player) return send(res, 400, { error: 'Aquest jugador no forma part de la partida' });
      player.connected = true;
      if (!player.card) player.card = createCard(game, player.id);
      game.status = 'playing';
      return send(res, 200, { player: { id: player.id, name: player.name }, card: player.card, game: publicGame(game, 'player') });
    }
    if (req.method === 'POST' && segments[3] === 'pause') {
      await pauseSpotify();
      game.paused = true;
      return send(res, 200, publicGame(game));
    }
    if (req.method === 'POST' && segments[3] === 'resume') {
      await resumeSpotify();
      game.paused = false;
      return send(res, 200, publicGame(game));
    }
    if (req.method === 'POST' && segments[3] === 'reveal') {
      if (!game.drawn.length) return send(res, 400, { error: 'Encara no hi ha cap cançó per revelar' });
      game.revealed = true;
      game.drawn.at(-1).revealed = true;
      return send(res, 200, publicGame(game));
    }
    if (req.method === 'POST' && segments[3] === 'draw') {
      if (game.drawn.length >= game.maxSongs) return send(res, 400, { error: 'Ja s’han extret totes les cançons configurades' });
      const remaining = game.playlist.songs.filter(song => !game.drawn.some(d => d.title === song.title && d.artist === song.artist));
      const selected = remaining[Math.floor(Math.random() * remaining.length)];
      const playback = await playSpotifySong(game, selected);
      const song = { number: game.drawn.length + 1, playlistNumber: selected.number, title: selected.title, artist: selected.artist, image: playback.image, spotifyUri: playback.uri, at: Date.now(), revealed: false };
      game.paused = false;
      game.revealed = false;
      game.drawn.push(song);
      return send(res, 200, publicGame(game));
    }
  }
  return send(res, 404, { error: 'Ruta no trobada' });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  try {
    if (req.method === 'GET' && url.pathname === '/callback') { await spotifyCallback(req, res, url); return; }
    if (url.pathname.startsWith('/api/')) { await api(req, res, url); return; }
    const requested = url.pathname === '/' ? '/index.html' : url.pathname;
    const file = path.normalize(path.join(publicDir, requested));
    if (!file.startsWith(publicDir)) { res.writeHead(403); res.end(); return; }
    const ext = path.extname(file);
    const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml' }[ext] || 'application/octet-stream';
    fs.readFile(file, (err, content) => {
      if (err) { res.writeHead(404); res.end('No trobat'); return; }
      res.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'no-store' }); res.end(content);
    });
  } catch (error) { send(res, 400, { error: error.message }); }
});

server.listen(port, '0.0.0.0', () => console.log(`Bingo Musical disponible a http://localhost:${port}`));
