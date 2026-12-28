# Tasks

## 1. Servidor

- [x] 1.1 Afegir `discovery` a `server/games-catalog.js` (disponible, config només `lyrics`, validació i defaults)
- [x] 1.2 A `createGame` (`server/services/game-service.js`), crear les partides `discovery` en `playing`, sense jugadors ni cartrons, carregant la playlist de Spotify si cal
- [x] 1.3 Afegir `assertAcceptsPlayers` i aplicar-la a `joinGame`, `heartbeat` i `markCell`
- [x] 1.4 Assegurar que `startGame` no s'aplica a `discovery` i que `publicGame` no exposa jugadors ni cartrons
- [x] 1.5 Afegir `normalizePlaylistDisplay` (defaults per tipus, booleans, `onlyDiscovered` forçat a fals sense `show`), desar `playlistDisplay` a la partida i exposar els defaults al catàleg
- [x] 1.6 Afegir `GET /api/games/:id/songs` (públic, només `discovery` amb `show`, 404 si no; filtra per revelades si `onlyDiscovered`) amb `number`, `title` i `artist` ordenats per número

## 2. Client

- [x] 2.1 Wizard: opció Descobriment, ometre el pas del cartró i redirigir al control en crear
- [x] 2.1b Pas de playlist del wizard: caselles «Mostrar playlist» i «Mostrar només cançons ja descobertes» (aquesta deshabilitada i desmarcada si la primera no està marcada) i enviar `playlistDisplay`
- [x] 2.2 `hostView`: amagar codi de sala, jugadors i propietaris per a `discovery`; mantenir l'enllaç a la TV
- [x] 2.3 `screenView`: variant amb QR cap a la llista només si `show`, sense jugadors, amb cançó actual, historial i «N de M»
- [x] 2.4 `/player?room=<id>` de `discovery`: pàgina de només lectura amb `número - títol - intèrpret` ordenat per número, consumint `/songs`, amb estats buit, llista no disponible, finalitzat i partida no trobada

## 3. Tests i documentació

- [x] 3.1 Tests de creació (estat `playing`, ignora `players`/`cardFields`), rebuig de `join`/`heartbeat`/`mark`, `playlistDisplay` (defaults, forçat de `onlyDiscovered`) i `/songs` (ordre, camps exposats, filtre de descobertes, 404 per a bingo o `show` fals), extracció sense repetir i finalització
- [x] 3.2 Test que el bingo no canvia (regressió) en mode simple i supabase
- [x] 3.3 Documentar el joc al README
