require('./helpers/only-mode')('supabase');
process.env.BINGO_MODE = 'supabase'; // aquest test cobreix el mode supabase
const { spawn } = require('child_process');

const port = 3104;

function startServer() {
  const child = spawn(process.execPath, ['server.js'], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: String(port), NODE_ENV: 'test' },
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
  const server = await startServer();
  try {
    const response = await fetch(`http://127.0.0.1:${port}/api/games`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}'
    });
    const data = await response.json();
    if (response.status !== 401 || data.code !== 'organizer_auth_required')
      throw new Error(`S’esperava 401 i s’ha rebut ${response.status}`);
    console.log('Auth test OK · creació de partida sense JWT rebutjada');
  } finally {
    server.kill('SIGTERM');
  }
}

main().catch(error => {
  console.error(`Auth test ERROR: ${error.message}`);
  process.exitCode = 1;
});
