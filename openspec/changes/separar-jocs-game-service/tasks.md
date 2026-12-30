# Tasks

## 1. Línia base i xarxa de seguretat

- [x] 1.1 Afegir `scripts/game-service-exports-test.js` que afirma la llista ordenada dels 35 exports actuals de `server/services/game-service.js`; verificar que passa en ambdós modes amb `npm test`.
- [x] 1.2 Anotar el recompte de línies de `game-service.js` (986) i els tests verds (32 per mode) com a línia base a la descripció del commit; verificar amb `wc -l` i `npm test`.

## 2. Errors i suport comú

- [x] 2.1 Crear `server/services/errors.js` amb `GameError` i `fail`; fer que `game-service.js` els importi i reexporti, i que `karaoke-service.js` importi `GameError` d'`errors.js`; verificar que `node -e "require('./server/services/karaoke-service')"` carrega sense `game-service` i que `npm test` és verd.
- [x] 2.2 Crear `server/services/game-support.js` amb `noteFallback`, `assertNotKaraoke`, `assertAcceptsPlayers`, els helpers de playlist, `isHitster`/`isHitsterMusic`/`isHitsterCustom` i `syncPlayback` (amb `lastPlaybackSync`), i fer que `game-service.js` els usi; verificar que `npm test` és verd i que `lastPlaybackSync` només apareix a `game-support.js` (`grep`).

## 3. Hitster: preguntes i correcció (pur)

- [x] 3.1 Crear `server/services/hitster/questions.js` amb `hitsterQuestion`, `hitsterExpertQuestion`, `hitsterMusicQuestion`, `hitsterSong`, `hitsterExpected`, `hitsterMusicExpected`, `hitsterAnswerCorrect`, `hitsterMusicAnswerCorrect`, `hitsterRoundSolution` i `hitsterStartOffset`; verificar que no té cap `require` de Spotify ni de `db/` i que `test:hitster-bso-domain` i `test:hitster-music` passen via la façana.

## 4. Hitster: rondes

- [x] 4.1 Crear `server/services/hitster/rounds.js` amb `prepareHitsterRound`, `startHitsterRound` (amb `hitsterPrepareLocks`), `answerHitster`, `resolveHitsterAnswer`, `confirmHitsterRound`, `finishHitsterRound`, `hitsterTick`, `hitsterAllPlayersAnswered` i `loadHitsterTrackMetadata`; verificar que `hitster-bso`, `hitster-music`, `hitster-custom`, `hitster-round-completion` i `musicbrainz-service` passen i que `hitsterPrepareLocks` només és a aquest fitxer.

## 5. Hitster: creació, inici i taulell

- [ ] 5.1 Crear `server/services/hitster/game.js` amb `createHitsterGame`, `createHitsterCustomGame`, l'inici de partida Hitster (la branca d'`startGame`), `markHitsterCell` i `setHitsterCorrectColor`; deixar a `game-service.js` només el despatx de dues línies; verificar que tots els tests de Hitster i `late-join` passen.

## 6. Bingo i Descobriment

- [ ] 6.1 Crear `server/services/discovery-service.js` amb `createDiscoveryGame`; verificar que `test:discovery` passa.
- [ ] 6.2 Crear `server/services/bingo-service.js` amb la creació del cartró (resta de `createGame` per a Bingo), la branca de cartró d'`startGame` i el marcatge del cartró; `createGame` queda com a despatxador; verificar que `smoke`, `wizard-config`, `playlist-limits`, `finished-game`, `late-join` i `lyrics` passen.

## 7. Façana, documentació i desplegament

- [ ] 7.1 Revisar `game-service.js`: només cicle de vida compartit, despatx i `module.exports` explícit; verificar que fa menys de 400 línies (`wc -l`), que el test d'exports passa i que el graf de `require` no té cicles (`node -e` de cada mòdul nou).
- [ ] 7.2 Executar `npm run lint` i `npm run format:check` i corregir el que calgui; verificar que els errors són 0 i que els *warnings* no superen la línia base (180).
- [ ] 7.3 Actualitzar `docs/tecnic.md` (arbre d'estructura i guia «Afegir un joc nou», que ara descriu l'estat real); verificar que els fitxers i camins esmentats existeixen.
- [ ] 7.4 Pujar una branca i verificar que els 4 jobs de CI passen i que la Preview de Vercel respon 200 a `/api/health` i `/api/mode`.

## Workflow follow-up

- Fer un commit per grup (2 a 6) perquè `git diff --color-moved` permeti revisar que només ha canviat la ubicació.
- Arxivar el canvi un cop la Preview de Vercel sigui verda.
