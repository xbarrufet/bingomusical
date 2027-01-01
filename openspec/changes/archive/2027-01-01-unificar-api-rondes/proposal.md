# Proposal

## Why

El servidor guarda una sola cosa, `game.rounds[]`, però `publicGame` la converteix en tres formes per al client: `drawn[]` i `timer` per a Bingo i Descobriment, i `hitster.round` per a Hitster (amb `drawn` buit). Cada consumidor del frontend ha de bifurcar per joc i tradueix els mateixos conceptes (ronda actual, revelat, temps, portada) amb noms diferents. Això bloqueja la lletra a Hitster (`lyrics-zone` depèn de `drawn`) i encareix qualsevol funció transversal. L'aplicació encara no és en producció, així que es pot substituir directament, sense camp de compatibilitat.

## What Changes

- **BREAKING** `publicGame` deixa d'emetre `drawn`, `timer` i `revealed`, i `hitster.round`. En lloc seu emet `rounds` (historial) i `round` (ronda actual o `null`), amb la mateixa forma per a tots els jocs.
- Una ronda pública té: `id`, `number`, `playlistNumber`, `status`, `startedAt`, `deadlineAt`, `timerPausedAt`, `song` i, només a Hitster, `hitster` amb les dades pròpies (color, pregunta, respostes, solució, revisió).
- `song` és sempre la pista de Spotify (títol, artista, any, portada, URI, durada), també a Hitster BSO; la informació de la pel·lícula o sèrie queda a `round.hitster.solution`.
- Emmascarat per audiència amb una sola regla: `song` és `null` mentre la ronda és `answering`, excepte per a admin; el jugador només rep `number`, `playlistNumber` i `status`.
- `hitster` a nivell de partida conserva només l'estat de la partida (`colors`, `correctColors`, `prepare`).
- El frontend (admin, TV i jugador) i els adaptadors de la TV passen a llegir `round`/`rounds`; desapareixen les bifurcacions per joc per a ronda actual, revelat i temps.
- Les partides desades no canvien: la forma pública es deriva de `game.rounds`.

## Capabilities

### New Capabilities

### Modified Capabilities
- `game-lifecycle`: l'estat de revelat únic per ronda passa a exposar-se amb `round.status` i `rounds[].status` (desapareixen `revealed` i `drawn[].revealed`), i s'hi afegeix el contracte públic uniforme de rondes.

## Impact

- Servidor: `server/game.js` (`publicGame`, `hitsterView`), `server/rounds.js` (s'eliminen `drawnItem`, `drawnItems` i `roundTimer`), i ús de la vista pública a `server/services/game-service.js` i `server/services/hitster/rounds.js`.
- Frontend: `public/js/admin/host.js`, `hitster-admin.js`, `organizer-home.js`, `wizard/step3.js`; `public/js/player/song-panel.js`, `hitster-player.js`, `card.js`, `mobile.js`; `public/js/screen/shell.js`, `tv-controls.js`, `played-grid.js`, `lyrics-zone.js` i els adaptadors `bingo.js` i `hitster.js`; `public/js/core/dom.js` i `main.js` si llegeixen els camps antics.
- Tests existents que comproven `drawn`, `timer`, `revealed` o `hitster.round`.
- Sense canvis a la base de dades ni a l'API d'accions (`draw`, `reveal`, `pause`...); només canvia la forma de la resposta de lectura. `drawnCount` de la llista de partides obertes no canvia (ja es calcula des de `rounds`).
- Prepara el change `lletra-hitster`, que passa a dependre d'aquest.
