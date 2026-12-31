## 1. Reproducció des de l'inici

- [x] 1.1 Eliminar `hitsterStartOffset` (`questions.js`, export a `game-service.js`) i `startOffsetMs` de la ronda i de `server/game.js`
- [x] 1.2 Cridar `playSpotifySong` sense `positionMs` a `prepareHitsterRound`

## 2. Pausa al deadline i continuïtat

- [x] 2.1 `hitsterTick`: pausar Spotify una sola vegada al deadline sense canviar l'estat `answering` (marca `deadlinePausedAt`/`pauseRequestedAt`, `playbackPauseError` si falla)
- [x] 2.2 Treure el tancament per «tots han respost» d'`answerHitster` i permetre respondre mentre és `answering` encara que hagi passat el deadline
- [x] 2.3 Assegurar que reprendre després de la pausa del deadline no torna a pausar ni toca el `deadlineAt`

## 3. Revelació

- [x] 3.1 Afegir `revealHitsterRound` i l'acció `hitster/reveal` a `server/routes/games.js` (idempotent, no pausa forçosament)
- [x] 3.2 Botó «Revela» a `hitster-admin.js` i a `tv-controls.js` (actiu només amb ronda `answering`); validació/confirmació només després de revelar
- [x] 3.3 Mantenir «Nova pregunta» deshabilitada fins que la ronda sigui `revealed`/`confirmed`; el servidor manté el 409

## 4. Proves i specs

- [x] 4.1 Actualitzar `hitster-bso-domain-test.js`, `game-service-exports-test.js` i `spotify-playback-test.js` (sense offset)
- [x] 4.2 Reescriure `hitster-round-completion-test.js`: pausa al deadline sense revelar, tots han respost no tanca, revela amb/sense pausa, bloqueig de la següent
- [x] 4.3 `openspec validate hitster-sense-seek-pausa-i-revela`
