const fs = require('fs');
const path = require('path');
const { playlistsDir, importedPlaylists } = require('./state');

function readPlaylists() {
  return fs
    .readdirSync(playlistsDir)
    .filter(file => file.endsWith('.json'))
    .map(file => {
      const source = JSON.parse(fs.readFileSync(path.join(playlistsDir, file), 'utf8'));
      const songs = Array.isArray(source.temes)
        ? source.temes
            .map((song, index) => ({
              number: song.numero ?? index + 1,
              title: String(song.cancion || song.titol || song.title || '').trim(),
              artist: String(song.autor || song.artista || song.artist || '').trim()
            }))
            .filter(song => song.title)
        : [];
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

module.exports = { readPlaylists, allPlaylists, playlistSummary };
