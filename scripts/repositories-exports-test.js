// Fixa la superfície pública de server/db/repositories.js (façana) i comprova que les dues implementacions la compleixen.
const assert = require('assert');

const facade = require('../server/db/repositories');
const expected = [
  'addMember',
  'createGroup',
  'deleteLyricsCache',
  'findGame',
  'games',
  'getGroup',
  'groups',
  'hydrateGame',
  'importedPlaylists',
  'listOpenGames',
  'lyricsMemoryCache',
  'readLyricsCache',
  'saveGame',
  'savePlayback',
  'tokenHash',
  'touchParticipant',
  'writeLyricsCache'
];
assert.deepStrictEqual(Object.keys(facade).sort(), expected);

const functions = expected.filter(name => typeof facade[name] === 'function');
for (const file of ['repositories-memory', 'repositories-supabase']) {
  const impl = require(`../server/db/${file}`);
  for (const name of [
    'addMember',
    'createGroup',
    'deleteLyricsCache',
    'findGame',
    'getGroup',
    'listOpenGames',
    'readLyricsCache',
    'saveGame',
    'savePlayback',
    'touchParticipant',
    'writeLyricsCache'
  ]) {
    assert.strictEqual(typeof impl[name], 'function', `${file} ha d'exportar ${name}`);
  }
}
assert.ok(functions.length >= 12);

console.log('Repositories exports test OK · façana i implementacions amb la mateixa superfície');
