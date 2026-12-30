const fs = require('fs');
const path = require('path');

// Carrega .env o config.env (sense sobreescriure variables ja definides).
function loadEnvFile() {
  const envPath = ['.env', 'config.env'].map(file => path.join(__dirname, '..', file)).find(file => fs.existsSync(file));
  if (!envPath) return;
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match || match[1] in process.env) continue;
    process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}
loadEnvFile();

const publicDir = path.join(__dirname, '..', 'public');
const playlistsDir = path.join(publicDir, 'playlists');
const port = Number(process.env.PORT || 3000);
// Estat en memòria compartit per totes les versions.
const games = new Map();
const groups = new Map();
const importedPlaylists = new Map();
const tvSessions = new Map();
const hitsterSoundtracks = new Map();
const hitsterMusicBlocks = new Map();
const hitsterMusicTracks = new Map();

module.exports = {
  publicDir,
  playlistsDir,
  port,
  games,
  groups,
  importedPlaylists,
  tvSessions,
  hitsterSoundtracks,
  hitsterMusicBlocks,
  hitsterMusicTracks
};
