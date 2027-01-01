# Tasks

## 1. Servidor: vista pública de rondes

- [x] 1.1 Crear el serialitzador de ronda pública amb l'emmascarat per audiència (admin, TV, jugador) a `server/game.js`/`server/rounds.js` i verificar amb tests per audiència per a Bingo, Descobriment i Hitster (`song` nul fins a revelar a la TV, només `number`/`playlistNumber`/`status` al jugador)
- [x] 1.2 Fer que `publicGame` emeti `rounds` i `round` i deixi d'emetre `drawn`, `timer`, `revealed` i `hitster.round`; reduir `hitster` a `{ colors, correctColors, prepare }`; verificar amb un test que la resposta no conté els camps antics
- [x] 1.3 Eliminar `drawnItem`, `drawnItems` i `roundTimer` de `server/rounds.js` i ajustar els usos a `game-service.js` i `hitster/rounds.js`; verificar amb `npm test` al servidor

## 2. Frontend d'administració

- [x] 2.1 Migrar `public/js/admin/host.js` i `organizer-home.js` a `rounds`/`round` (fitxa actual, historial, comptador, revelat i botó de Nova cançó); verificar que la consola d'una partida de Bingo funciona igual
- [x] 2.2 Migrar `public/js/admin/hitster-admin.js` i `wizard/step3.js` a `round.hitster`/`round.song`; verificar la consola d'una partida Hitster

## 3. Frontend del jugador

- [x] 3.1 Migrar `public/js/player/song-panel.js`, `card.js` i `mobile.js` a `rounds`/`round`; verificar que el cartró marca les cançons sortides i que el jugador no rep cap cançó sense revelar
- [x] 3.2 Migrar `public/js/player/hitster-player.js` a `round.hitster`; verificar el flux de resposta d'un jugador de Hitster

## 4. Frontend de la TV

- [x] 4.1 Migrar el shell i els adaptadors (`shell.js`, `adapters/bingo.js`, `adapters/hitster.js`) perquè `hasSong`, `prompt` i `solution` llegeixin `round`; verificar la TV de Bingo, Descobriment i Hitster a mà
- [x] 4.2 Migrar `tv-controls.js`, `played-grid.js` i `lyrics-zone.js` a `rounds`/`round` (temps, botons, graella i refresc de lletra per `round.number` i `round.status`); verificar amb els tests existents de la TV i de Bingo

## 5. Tancament

- [x] 5.1 Cercar `drawn`, `timer`, `revealed` i `hitster.round` a `public/` i `server/` i verificar que no en queden usos del contracte antic
- [x] 5.2 Executar `npm test` i `openspec validate unificar-api-rondes --strict` sense errors
- [x] 5.3 Prova manual d'una partida completa de Bingo, Descobriment i Hitster (admin, TV i jugador)

## Workflow follow-up

- Arxivar el change i sincronitzar les specs un cop verificada la prova manual.
- Aplicar després `lletra-hitster`, que depèn d'aquest.
