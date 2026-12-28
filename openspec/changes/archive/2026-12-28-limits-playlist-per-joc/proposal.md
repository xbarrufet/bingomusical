# Proposal

## Why

El rang de cançons per playlist (25–90 per defecte) és una restricció del cartró de Bingo, però ara s'aplica a tots els jocs i es fa en silenci: el servidor amaga les playlists de Spotify fora de rang i l'organitzador no sap per què en falten. A Descobriment (i al futur Hitster) no hi ha cartró, així que no hi ha cap motiu per limitar la mida de la playlist.

## What Changes

- El rang de cançons passa a ser una propietat de cada joc: el **Bingo** el manté (`BINGO_MIN_PLAYLIST_SONGS`–`BINGO_MAX_PLAYLIST_SONGS`, 25–90 per defecte); **Descobriment** i **Hitster** no tenen límit (només cal almenys una cançó).
- `GET /api/spotify/playlists` accepta `?gameType=` i només filtra per mida quan aquest joc té rang; sense `gameType` es comporta com el Bingo.
- Al pas 2 del wizard, quan el joc té rang, es mostra un avís visible amb el rang («Només es mostren les playlists amb entre 25 i 90 cançons»). Quan no en té, es mostren totes les playlists i l'avís ho diu.
- Canviar de joc al pas 1 i tornar al pas 2 recarrega la llista amb les regles del joc triat.
- La creació d'una partida valida el rang segons el seu joc: una playlist de 10 o de 300 cançons és vàlida a Descobriment i invàlida al Bingo.
- La càrrega i la importació de playlists deixen d'aplicar el rang per si mateixes: el rang el decideix el joc.
- El catàleg de jocs retorna el rang de cada joc (`playlistLimits`, `null` si no en té) en lloc d'un únic rang global.
- El pas 2 afegeix un **camp de cerca** de text lliure sobre la llista i, quan el joc té rang, un **checkbox «Filtre 25–90»** (activat per defecte) a la dreta del camp. Activat, s'amaguen les playlists de fora de rang; desactivat, es mostren totes, i també es poden triar les de més del màxim.
- **Al Bingo el màxim és un tall, no un rebuig**: si la playlist triada té més cançons que `BINGO_MAX_PLAYLIST_SONGS` (90 per defecte), el sistema en tria aleatòriament aquest nombre i la partida usa només aquesta selecció, que es fa una sola vegada en carregar les cançons a la partida. El mínim continua rebutjant. El pas 2 avisa quan se'n triaran a l'atzar.
- `GET /api/spotify/playlists` accepta `limits=off` per retornar el llistat complet; el wizard sempre el demana així i aplica cerca i filtre al navegador.
- No canvia: el Bingo continua amb 25–90 i les mateixes variables d'entorn; amb el filtre activat (per defecte) les playlists fora de rang continuen amagades.

## Capabilities

### New Capabilities
<!-- Cap -->

### Modified Capabilities
- `playlist-catalog`: el requisit «Límits de mida de playlist» passa a ser per joc (Bingo té rang, Descobriment i Hitster no).
- `spotify-integration`: el llistat de playlists de l'organitzador filtra segons el joc, i la càrrega d'una playlist no aplica cap rang pròpia.
- `game-creation-wizard`: el pas 2 té cerca i checkbox del filtre, mostra l'avís del rang del joc i recarrega les playlists en canviar de joc.
- `discovery-game`: la creació accepta playlists de qualsevol mida (almenys una cançó) i el pas de playlist ho indica.
- `game-lifecycle`: la validació de la mida de la playlist en crear una partida depèn del joc.

## Impact

- `server/games-catalog.js`: `playlistLimits` per joc i al catàleg públic (substitueix `playlistSongs`).
- `server/services/game-service.js`: `assertPlaylistSize` rep el joc; `startGame` i `changePlaylist` (Bingo) usen el rang del Bingo.
- `server/spotify.js` i `server/routes/spotify.js`: `listSpotifyPlaylists` i `loadSpotifyPlaylist` reben el rang com a paràmetre opcional; ruta amb `?gameType=`.
- `server/games-catalog.js` i `server/services/game-service.js`: el rang del joc distingeix mínim (rebutja) i màxim (retalla a l'atzar al Bingo).
- `public/app.js` i `public/styles.css`: cerca, checkbox del filtre, avís del rang, recàrrega de la llista en entrar al pas 2 i en canviar de joc, i ús del rang del joc a `playlistIssue`.
- `docs/funcional.md` i `docs/tecnic.md`: límits per joc.
- Sense dependències ni migracions. Les playlists molt llargues a Descobriment fan més pàgines a Spotify i una llista més llarga a la TV (ja ajusta la mida del text).
- Fora d'abast: canviar el valor del màxim del Bingo (continua en 90) i la importació per URL.
