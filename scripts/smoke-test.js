const { spawn } = require('child_process');

const port = 3102;
const base = `http://127.0.0.1:${port}`;

async function request(path, options) {
  const response = await fetch(`${base}${path}`, options);
  const raw = await response.text();
  let data = {};
  try {
    data = raw ? JSON.parse(raw) : {};
  } catch {
    data = raw;
  }
  if (!response.ok) throw new Error(`${options?.method || 'GET'} ${path}: ${response.status} ${raw}`);
  return data;
}

async function waitForServer(process) {
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('El servidor no ha arrencat a temps')), 8000);
    process.stdout.on('data', chunk => {
      if (chunk.toString().includes('Bingo Musical disponible')) {
        clearTimeout(timer);
        resolve();
      }
    });
    process.on('error', reject);
    process.on('exit', code => {
      if (code && code !== 0) reject(new Error(`El servidor ha acabat amb codi ${code}`));
    });
  });
}

async function main() {
  const server = spawn(process.execPath, ['server.js'], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: String(port), NODE_ENV: 'test', BINGO_TEST_AUTH_BYPASS: '1' },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  try {
    await waitForServer(server);
    const playlists = await request('/api/playlists');
    if (!playlists.length) throw new Error('No hi ha playlists locals');
    const playlist = playlists.find(item => item.songCount >= 25);
    if (!playlist) throw new Error('No hi ha cap playlist amb 25 temes');
    const game = await request('/api/games', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playlistId: playlist.id, players: ['Prova'], cardFields: ['number', 'title', 'artist'] })
    });
    const joined = await request(`/api/games/${game.id}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: 'p1' })
    });
    if (joined.card?.cells?.length !== 27) throw new Error('El cartró no té la graella 3×9 esperada');
    if (joined.player?.name !== 'Prova') throw new Error('El jugador no s’ha unit correctament');
    await request(`/api/games/${game.id}/heartbeat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: joined.player.id, joinToken: joined.joinToken })
    });
    console.log(`MVP smoke test OK · partida ${game.id} · ${joined.card.cells.length} cel·les`);
  } finally {
    server.kill('SIGTERM');
  }
}

main().catch(error => {
  console.error(`MVP smoke test ERROR: ${error.message}`);
  process.exitCode = 1;
});
