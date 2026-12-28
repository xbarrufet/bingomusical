# Tasks

## 1. Rang per joc al servidor

- [x] 1.1 Afegir `playlistLimits` a cada definició de `server/games-catalog.js` (Bingo amb els valors de `config.js`; Descobriment i Hitster `null`), el helper `playlistLimitsFor(gameType)` i exposar `playlistLimits` per joc al catàleg públic substituint `playlistSongs`; verificar amb un test que el catàleg retorna `{ min: 25, max: 90 }` per al Bingo i `null` per a Descobriment i Hitster, i que respecta `BINGO_MIN/MAX_PLAYLIST_SONGS`
- [x] 1.2 Fer que `assertPlaylistSize(count, limits)` de `server/services/game-service.js` usi el rang del joc (sense rang només exigeix una cançó) a `createGame`, `startGame` i `changePlaylist`; verificar amb tests que una playlist de 8 i una de 300 cançons s'accepten a Descobriment i es rebutgen al Bingo amb el rang al missatge, i que una buida es rebutja a tots dos
- [x] 1.3 Fer que `listSpotifyPlaylists` i `loadSpotifyPlaylist` de `server/spotify.js` rebin el rang com a paràmetre opcional (per defecte el del Bingo en el llistat; cap en la càrrega) i que `startGame` i `prefetchLyricsFor` hi passin el rang del joc de la partida; verificar amb tests amb Spotify simulat que el llistat filtra per al Bingo, retorna totes (menys les buides) per a Descobriment, i que la càrrega no rebutja per mida
- [x] 1.4 Fer que `GET /api/spotify/playlists` llegeixi `?gameType=` (sense paràmetre = Bingo, desconegut = 400) a `server/routes/spotify.js` i treure la validació de rang de `POST /api/playlists/import`; verificar amb tests de les rutes (bingo, discovery, sense paràmetre, joc desconegut, importació d'una playlist fora de rang)
- [x] 1.5 Cobrir el rang per joc als tests existents i nous (`scripts/discovery-test.js`, `scripts/wizard-config-test.js`, i una prova de les rutes de playlists) i registrar el que sigui nou a `scripts/run-tests.js` i `package.json`; verificar amb `node scripts/run-tests.js all`

- [x] 1.6 Treure `ignorePlaylistLimits` de `server/games-catalog.js` (`bingoNormalize`, `playlistLimitsFor(gameType)`) i de `server/services/game-service.js`; fer que `assertPlaylistSize` del Bingo només rebutgi per sota del mínim
- [x] 1.7 Retallar a l'atzar al màxim les cançons del Bingo en carregar-les a la partida (en crear si ja en té, en iniciar si és de Spotify), una sola vegada, i actualitzar `maxSongs`; verificar amb tests que una playlist de 300 cançons dona 90 cançons úniques, que la selecció es conserva en rellegir la partida, que una de 40 les usa totes i que menys de 25 es rebutja
- [x] 1.8 Reescriure a `scripts/playlist-limits-test.js` la prova a mig fer (Spotify gran amb el flag) per a la regla nova; verificar amb `node scripts/run-tests.js all`

## 2. Wizard

- [x] 2.1 A `public/app.js`, carregar les playlists en entrar al pas 2 (`ensurePlaylists`) amb `?gameType=` i recarregar-les només si el joc ha canviat, mostrant l'indicador de càrrega; verificar al navegador que passar de Bingo a Descobriment i tornar al pas 2 canvia la llista
- [x] 2.2 Mostrar l'avís del rang a sobre de la llista del pas 2 (rang del catàleg del joc, o «Es mostren totes les teves playlists»), usar el rang del joc a `playlistIssue` i repetir el rang al missatge de «sense playlists»; verificar amb el navegador amb Bingo (avís 25–90, llista filtrada) i Descobriment (avís «totes», playlists curtes i llargues visibles)

- [x] 2.3 Afegir al pas 2 el camp de cerca i el checkbox del filtre de quantitat (`limits=off` al servidor; el checkbox només controla la visibilitat)
- [x] 2.4 Al pas 2, avisar «Se'n triaran N a l'atzar» quan es tria al Bingo una playlist amb més cançons que el màxim, i deixar-la triable amb el filtre desactivat; verificar al navegador amb una playlist de més de 90 cançons

## 3. Documentació i verificació

- [x] 3.1 Actualitzar `docs/funcional.md` i `docs/tecnic.md` (rang per joc, avís al wizard, `?gameType=`, `playlistLimits` al catàleg, `BINGO_MIN/MAX_PLAYLIST_SONGS` només per al Bingo); verificar que cap taula o frase continua dient que el rang és global
- [x] 3.2 Passada final amb `node scripts/run-tests.js all` i `openspec validate limits-playlist-per-joc --strict`, més una prova manual amb Spotify real: una playlist de menys de 25 o de més de 90 cançons surt a Descobriment i no al Bingo; verificar que passen i que el Bingo no ha canviat
