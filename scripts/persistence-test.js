require('./helpers/only-mode')('supabase');
// Prova d'integració: reinicia el servidor i espera recuperar la partida d'un Supabase REAL (credencials a config.env).
// `npm test` buida les variables de Supabase i la salta; s'executa a mà amb `npm run test:persistence`.
if (process.env.SUPABASE_URL === '') {
  console.log('SKIP persistence-test.js: necessita un Supabase real (npm run test:persistence)');
  process.exit(0);
}
process.env.BINGO_MODE = 'supabase'; // aquest test cobreix el mode supabase
const { spawn } = require('child_process');

const port = 3103;
const base = `http://127.0.0.1:${port}`;

async function request(path, options) {
  const response = await fetch(`${base}${path}`, options);
  const raw = await response.text();
  const data = raw ? JSON.parse(raw) : {};
  if (!response.ok) throw new Error(`${options?.method || 'GET'} ${path}: ${response.status} ${raw}`);
  return data;
}

function startServer() {
  const child = spawn(process.execPath, ['server.js'], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: String(port), NODE_ENV: 'test', BINGO_TEST_AUTH_BYPASS: '1' },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('El servidor no ha arrencat a temps')), 8000);
    child.stdout.on('data', chunk => {
      if (chunk.toString().includes('Bingo Musical disponible')) {
        clearTimeout(timer);
        resolve(child);
      }
    });
    child.once('error', reject);
    child.once('exit', code => {
      if (code && code !== 0) reject(new Error(`El servidor ha acabat amb codi ${code}`));
    });
  });
}

async function main() {
  let server;
  try {
    server = await startServer();
    const playlists = await request('/api/playlists');
    const playlist = playlists.find(item => item.songCount >= 25);
    if (!playlist) throw new Error('No hi ha cap playlist amb 25 temes');
    const game = await request('/api/games', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playlistId: playlist.id, players: ['Persistència'], cardFields: ['number', 'title', 'artist'] })
    });
    server.kill('SIGTERM');
    await new Promise(resolve => server.once('exit', resolve));
    server = await startServer();
    const restored = await request(`/api/games/${game.id}`);
    if (restored.id !== game.id || restored.players?.[0]?.name !== 'Persistència')
      throw new Error('La partida no s’ha reconstruït després del reinici');
    console.log(`Persistence test OK · partida ${game.id} reconstruïda després del reinici`);
  } finally {
    if (server && !server.killed) server.kill('SIGTERM');
  }
}

main().catch(error => {
  console.error(`Persistence test ERROR: ${error.message}`);
  process.exitCode = 1;
});
