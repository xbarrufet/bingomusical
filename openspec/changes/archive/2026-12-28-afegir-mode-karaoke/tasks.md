# Tasks

## 1. Tipus `karaoke` i creació de la sessió

- [x] 1.1 Afegir `karaoke` a `server/games-catalog.js` (`usesPlayers: true`, sense playlist, lletra sempre visible, fora de la llista que mostra el wizard) i fer que `lyricsMode()` retorni `always` per a aquest tipus; verificar amb un test que el catàleg del wizard no el llista i que `configForGame` no falla
- [x] 1.2 Afegir `createKaraokeGame` a `server/services/game-service.js`: crea la partida sense playlist ni cartrons, amb codi de sala, `hostId` i estat `playing`, i fa que `draw`, `reveal` i `mark` responguin 400 per al tipus `karaoke`; verificar amb tests de `game-lifecycle` (creació sense playlist, sense cartrons, 400 a `draw`)
- [x] 1.3 Exposar la creació a `POST /api/games` amb `gameType: 'karaoke'` i comprovar que `listOpenGames` l'inclou amb el tipus; verificar que apareix a partides obertes amb l'etiqueta Karaoke

## 2. Cua de peticions (persistència)

- [x] 2.1 Afegir la migració `supabase/migrations/2026122800xx_karaoke_requests.sql` amb la taula `karaoke_requests` (`id`, `game_id`, `participant_id` nullable, `requester_name`, `song_snapshot`, `position`, `status`, `created_at`), l'índex únic parcial per jugador en estat `pending`, RLS activada i cap política; verificar que s'aplica sobre les migracions existents
- [x] 2.2 Afegir al repositori les funcions de la cua (afegir, llistar pendents, cancel·lar, agafar la primera amb actualització atòmica, retornar a pendent) amb el patró dual Supabase / memòria; verificar amb un test que passi en els dos modes, incloent dues peticions simultànies d'un mateix jugador, dues amb una sola plaça lliure i dos «agafa» simultanis

## 3. Cerca i peticions (API)

- [x] 3.1 Afegir `searchSpotifyTracks(query, organizerId)` a `server/spotify.js` (`/v1/search`, límit 10, normalitzat a `{ id, uri, title, artist, durationMs, image }`); verificar amb un test amb Spotify simulat, incloent cap resultat i error de Spotify
- [x] 3.2 Afegir `GET /api/games/:id/karaoke/search` amb autenticació d'organitzador o de jugador, mínim de 2 caràcters, límit de peticions per jugador (429) i 409 en finalitzar; verificar els escenaris de `karaoke-song-search` (sense token 401, excés 429, sessió acabada 409)
- [x] 3.3 Afegir `POST /api/games/:id/karaoke/request`: valida la cançó contra Spotify per l'id, comprova la lletra amb `ensureLyrics` (prioritat alta), rebutja si no n'hi ha o LRCLIB falla, aplica el límit d'una per jugador (l'organitzador exempt, nom «Organitzador») i el màxim de 5 peticions pendents en total (inclosa l'organitzador, atòmic) i afegeix al final; verificar amb tests de `karaoke-queue` i comprovar que la cerca sola no fa cap consulta a LRCLIB
- [x] 3.4 Afegir `POST /api/games/:id/karaoke/cancel`: l'organitzador cancel·la qualsevol petició pendent, el jugador només la seva, la TV rep 403 i una petició ja sonant rep 409; verificar tots els escenaris de cancel·lació
- [x] 3.5 Afegir la ruta `karaoke/search`, `request`, `cancel` i `play` a `server/routes/games.js` mantenint l'ordre d'autorització (la credencial de TV es resol abans); verificar que una TV només passa a `play` i `lyrics/offset`, `pause` i `resume`

## 4. «Reprodueix» i estat públic

- [x] 4.1 Afegir `playKaraoke(game, organizer)` a `game-service.js`: agafa la primera petició, crida `playSpotifySong`, i deixa la partida com `drawSong` (`startPlayback`, `drawn.push` revelat amb `requestedBy` i `playlistNumber` en seqüència, `paused = false`); si Spotify falla, la petició torna a `pending`; verificar amb tests (cua buida, dues ordres alhora, substituir la cançó, error de Spotify)
- [x] 4.2 Afegir `karaoke/play` a `TV_ACTIONS` només per a partides `karaoke`; verificar que una TV d'un Bingo rep 403 i que la d'un Karaoke pot reproduir
- [x] 4.3 Estendre `publicGame` amb `karaoke: { queue, current }` per audiència (cap token ni id de jugador a les vistes públiques; `mine` a la vista de jugador); verificar amb tests que `screen` i `player` no filtren res sensible
- [x] 4.4 Crear `scripts/karaoke-test.js` amb tots els escenaris de `karaoke-session`, `karaoke-song-search`, `karaoke-queue`, i els deltes de `game-lifecycle` i `smarttv-control`, i registrar-lo a `package.json` (`test:karaoke`) i a `scripts/run-tests.js` per als dos modes; verificar amb `node scripts/run-tests.js all`

## 5. Pantalla i lletra

- [x] 5.1 A `screenView`, tractar `karaoke` com a tipus propi: cançó actual amb «demanat per», panell «Properes», QR i codi de sala, estat buit; verificar manualment amb una sessió amb i sense cançons a la cua
- [x] 5.2 Fer que la lletra sense temps faci scroll proporcional a `(elapsedMs + offsetMs) / durationMs` amb el rellotge local, amb pausa i indicador «lletra sense sincronitzar», i activar els botons de sync també per a lletra plana de Karaoke; verificar amb un test del càlcul del scroll i manualment amb una cançó sense LRC
- [x] 5.3 A `mountTvControls`, mostrar «Reprodueix», Pausa/Reprèn i la sincronització en Karaoke (sense Revela ni Nova cançó), navegables amb el comandament; verificar manualment amb una TV vinculada

## 6. Consola d'administració i jugador

- [x] 6.1 Afegir el botó «Karaoke» a la portada, al costat de «Nova partida», amb la mateixa guia de sessió i Spotify, i que crea la sessió sense wizard, obre la finestra de la pantalla i va a la consola; verificar manualment i amb el test de `home-screen` (inclòs mòbil estret)
- [x] 6.2 Crear el component de cerca compartit (camp, debounce, candidats, estat «comprovant lletra», missatge de sense lletra o ja tens una petició); verificar manualment amb candidats amb lletra, sense lletra i sense resultats
- [x] 6.3 Crear `karaokeAdminView`: cerca, cua amb «Cancel·la», «Reprodueix», pausa/reprèn, sync, «Vincular TV» i «Finalitzar la sessió»; verificar manualment el flux complet de la sessió
- [x] 6.4 Crear `karaokePlayerView` i fer-la servir en entrar a una sala `karaoke` (codi, QR i enllaç), amb la cerca, la cua, «Cancel·la» de la seva petició i el missatge de cua plena; verificar manualment amb dos jugadors, incloent la segona petició rebutjada
- [x] 6.5 Recuperar sessions de Karaoke obertes a la portada amb l'etiqueta Karaoke; verificar amb el test d'`open-games-recovery`

## 7. Documentació i verificació global

- [x] 7.1 Actualitzar `docs/funcional.md` i `docs/tecnic.md` (nou tipus, cua, cerca, lletra plana, migració) i el README si cal; verificar que reflecteixen les rutes i la taula noves
- [x] 7.2 Passada final amb `node scripts/run-tests.js all` i `openspec validate afegir-mode-karaoke --strict`, més una prova de punta a punta amb Spotify real (cerca, dues peticions, «Reprodueix» des de l'admin i la TV, cancel·lar, finalitzar); verificar que passen i que no hi ha regressions a Bingo ni Descobriment
