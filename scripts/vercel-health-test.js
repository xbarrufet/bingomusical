const { spawn } = require('child_process');

const port = 3105;
const server = spawn(
  process.execPath,
  [
    '-e',
    `const http=require('http');const handler=require('./api/health');http.createServer((req,res)=>{res.status=(code)=>{res.statusCode=code;return res};res.json=(body)=>{res.setHeader('content-type','application/json');res.end(JSON.stringify(body))};handler(req,res)}).listen(${port},'127.0.0.1')`
  ],
  { cwd: process.cwd(), stdio: ['ignore', 'ignore', 'pipe'] }
);

async function main() {
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('health local timeout')), 3000);
      const check = async () => {
        try {
          const response = await fetch(`http://127.0.0.1:${port}/api/health`);
          const data = await response.json();
          if (!response.ok || !data.ok) throw new Error('health response invalid');
          clearTimeout(timer);
          resolve();
        } catch {
          setTimeout(check, 50);
        }
      };
      check();
      server.on('error', reject);
    });
    console.log('Vercel health function OK');
  } finally {
    server.kill('SIGTERM');
  }
}

main().catch(error => {
  console.error(`Vercel health test ERROR: ${error.message}`);
  process.exitCode = 1;
});
