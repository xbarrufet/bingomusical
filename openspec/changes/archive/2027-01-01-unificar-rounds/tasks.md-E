# Tasks

## 1. Model de ronda i persistència

- [x] 1.1 Crear el mòdul de rondes amb la forma comuna (`id`, `number`, `playlistNumber`, `song`, `startedAt`, `revealed`, `deadlineAt?`, `extra?`) i el helper `currentRound(game)`; verificar-ho amb un test unitari de creació i lectura de la ronda actual
- [x] 1.2 Substituir `game.drawn` per `game.rounds` a la creació de partides (`bingo-service`, `discovery-service`, `karaoke-service`, `hitster/game`) i verificar que `npm run test:smoke` passa
- [ ] 1.3 Migració Supabase en dues passes: `games.rounds jsonb` (additiva) i, a part, eliminar la taula `draws`; verificar que totes dues s'apliquen en una base buida i que la primera deixa funcionar el codi anterior
- [x] 1.4 Adaptar `repositories-common` i `repositories-supabase` per llegir i escriure `rounds`, i deixar de persistir `draws`, `usedSoundtrackIds` i `prepare`; mantenir `game_config.hitster` amb `{ skippedTrackIds, correctColors }`; verificar-ho amb `npm run test:persistence`
- [x] 1.5 Comprovar que el mode local (SQLite desa la partida com a JSON) funciona sense canvis d'esquema, i verificar-ho amb `npm run test:local-persistence` i `npm run test:sqlite`

## 2. Vista pública derivada

- [x] 2.1 Fer que `publicGame` derivi `drawn` (variants admin, screen i player) des de `rounds`, i emeti sempre `playlistNumber`; verificar que el JSON públic d'una partida Bingo és idèntic al d'abans amb un test de comparació
- [x] 2.2 Derivar `hitster.round` des de la ronda actual (`extra.hitster`) i `number` des de `round.number`; verificar que la vista Hitster no canvia amb `npm run test:smoke`
- [x] 2.3 Adaptar `karaokeView` i `listOpenGames` (`drawnCount`) a `rounds`; verificar el flux de Karaoke amb els tests existents

## 3. Bingo, Discovery i Karaoke

- [x] 3.1 Reescriure `drawSong` i `revealSong` sobre `rounds` (anti-repetició per cançó, límit de Discovery, `playlistNumber` a l'arrel); verificar-ho amb els tests de partida
- [x] 3.2 Adaptar `markCell`, el càlcul de cartrons marcats i `game-service` (`revealed`, `songsDrawn`) a `rounds`; verificar que el marcatge segueix coincidint amb les cançons extretes
- [x] 3.3 Fer que el «Reprodueix» de Karaoke creï una ronda amb `extra.karaoke` (`requestedBy`, `requestId`) i `playlistNumber: null`; verificar la cua de Karaoke amb els tests existents
- [x] 3.4 Esborrar `rounds` (i les respostes que contenen) a `closeGame`; verificar que una partida tancada no conserva rondes en recuperar-la

## 4. Hitster

- [x] 4.1 Fer que `prepareHitsterRound` empenyi una ronda a `rounds` amb `extra.hitster` (color, dificultat, pregunta, respostes, solució, estat, revisió, `soundtrack`), en lloc d'escriure `currentRound`; verificar que una ronda es prepara i apareix a la vista
- [x] 4.2 Derivar els ids ja usats de `rounds` (substitueix `usedSoundtrackIds`) i mantenir `skippedTrackIds` a `game.hitster`; verificar que no es repeteix cap cançó en diverses rondes consecutives
- [x] 4.3 Adaptar `answerHitster`, `resolveHitsterAnswer`, `confirmHitsterRound`, `revealHitsterRound`, `finishHitsterRound` i el venciment del temps perquè treballin sobre la ronda actual; verificar amb el test de rondes Hitster
- [x] 4.4 Adaptar la revisió de Custom (`custom-review`) i `setHitsterCorrectColor` a la nova ubicació; verificar el flux de confirmació de dades Custom
- [x] 4.5 Deixar de persistir `game.hitster.prepare` i verificar que recuperar una partida no mostra un «preparant» antic

## 5. Rellotge i lletra

- [x] 5.1 Canviar la condició de `publicPlayback` i `lyricsPayload` de `drawn` a la ronda actual; verificar-ho amb `npm run test:lyrics`
- [x] 5.2 Verificar que Hitster té ara `playback` a la vista pública, sense activar la lletra (`lyricsMode` continua `off` per a Hitster)

## 6. Temps per cançó al Bingo i Discovery

- [x] 6.1 Acceptar i validar `config.songSeconds` opcional (enter 1–600) a Bingo i Discovery a `games-catalog`; verificar que valors invàlids són rebutjats i que buit és vàlid
- [x] 6.2 Posar `deadlineAt` a la ronda només quan hi ha `songSeconds`, amb pausa i represa coherents amb Hitster; verificar-ho amb un test de partida amb i sense temps
- [ ] 6.3 Afegir el camp «Temps per cançó» al pas 1 del wizard (Bingo i Discovery), amb error i conservació en tornar enrere; verificar-ho amb `npm run test:wizard`
- [ ] 6.4 Mostrar el compte enrere a la casella de la cançó de la TV (només si hi ha temps, 0 en vèncer, aturat en pausa) sense canviar-ne l'alçada; verificar-ho manualment a la TV amb una partida amb temps i una sense

## 7. Neteja de clients

- [ ] 7.1 Esborrar els fallbacks `playlistNumber || number` de `public/js/admin/host.js`, `public/js/screen/played-grid.js` i `public/js/screen/adapters/bingo.js`; verificar que l'historial i la graella de la TV i l'admin es veuen igual
- [x] 7.2 Revisar que no queden referències a `game.drawn` ni `hitster.currentRound` al servidor (`grep`) i que `npm test` complet passa
- [x] 7.3 Actualitzar la memòria del futur refactor de draw/round i lletra Hitster perquè apunti a aquest change

## Workflow follow-up

- Activar la lletra a Hitster Custom és un change posterior.
- Arxivar el change quan estigui revisat.
