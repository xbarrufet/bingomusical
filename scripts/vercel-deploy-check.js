const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const envFile = ['.env', 'config.env'].map(name => path.join(root, name)).find(file => fs.existsSync(file));
const values = {};
if (envFile) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (match) values[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}
for (const key of Object.keys(values)) if (!process.env[key]) process.env[key] = values[key];

const required = [
  'SUPABASE_URL',
  'SUPABASE_SECRET_KEY',
  'SUPABASE_PUBLISHABLE_KEY',
  'SPOTIFY_TOKEN_ENCRYPTION_KEY',
  'SPOTIFY_STATE_SECRET'
];
const missing = required.filter(key => !process.env[key]);
const placeholders = required.filter(key => /posa_aqui|example|<project|<només/i.test(process.env[key] || ''));
const files = ['vercel.json', 'api/index.js', 'public/index.html'];
const missingFiles = files.filter(file => !fs.existsSync(path.join(root, file)));
const redirect = process.env.SPOTIFY_REDIRECT_URI || 'http://127.0.0.1:3000/api/spotify/callback';

if (missing.length || placeholders.length || missingFiles.length) {
  if (missing.length) console.error(`Variables que falten: ${missing.join(', ')}`);
  if (placeholders.length) console.error(`Variables amb placeholder: ${placeholders.join(', ')}`);
  if (missingFiles.length) console.error(`Fitxers que falten: ${missingFiles.join(', ')}`);
  process.exit(1);
}

console.log(`Vercel deploy check OK · ${envFile ? path.basename(envFile) : 'variables del procés'} · ${files.length} fitxers`);
if (process.env.SPOTIFY_CLIENT_ID || process.env.SPOTIFY_CLIENT_SECRET)
  console.warn(
    'Avís: SPOTIFY_CLIENT_ID i SPOTIFY_CLIENT_SECRET ja no es fan servir; cada organitzador introdueix les seves a l’aplicació. Pots retirar-les de l’entorn.'
  );
if (!redirect.endsWith('/api/spotify/callback'))
  console.warn(`Avís: SPOTIFY_REDIRECT_URI apunta a ${redirect}; actualitza-la a /api/spotify/callback per al deploy.`);
