## Context

`prepareHitsterRound` calcula `startOffsetMs` i el passa a `playSpotifySong`. `hitsterTick` i `answerHitster` (quan responen tots) criden `finishHitsterRound`, que posa la ronda a `revealed`, calcula la solució i pausa Spotify. `confirmHitsterRound` tanca la ronda (`confirmed`). Pause/resume manuals ja desplacen el `deadlineAt` amb `timerPausedAt`.

## Goals / Non-Goals

**Goals:** reproduir sempre des de l'inici; pausar (no revelar) al deadline; reprendre; revelació explícita; bloquejar la cançó següent fins revelar.
**Non-Goals:** canviar Bingo/Karaoke/Descobriment, ni el flux de validació i confirmació posterior.

## Decisions

1. **Eliminar el seek**: `playSpotifySong` es crida sense `positionMs`; s'elimina `hitsterStartOffset` i el camp `startOffsetMs` (de la ronda i `server/game.js`). Alternativa descartada: deixar-ho a 0 (manté codi mort).
2. **Deadline = pausa, no tancament**: `hitsterTick` només pausa Spotify una vegada (marca `round.deadlinePausedAt`, reutilitzant la idempotència de `pauseRequestedAt`) i la ronda continua `answering`. Es manté el comptador a 0.
3. **Reprendre**: s'usa l'acció existent de pause/resume. En reprendre després del deadline la cançó continua des d'on era i el deadline NO es torna a aplicar (no es repausa).
4. **Revelació**: nova acció `POST /api/games/:id/hitster/reveal` que crida l'actual `finishHitsterRound` (estat `revealed`, solució, respostes tancades). Ja no pausa forçosament: si la cançó sona, continua. Idempotent. Disponible tant a `answering` amb música sonant com pausada.
5. **Respostes després del deadline**: es mantenen obertes fins que es revela (assumpció: l'objectiu és donar temps de resposta mentre se segueix escoltant). Eliminar el tancament de `answerHitster` quan han respost tots.
6. **Bloqueig de la següent**: el servidor ja rebutja `prepareHitsterRound` amb ronda `answering` (409); això passa a ser la garantia. Admin/TV deshabilita «Nova pregunta» mentre `status === 'answering'` (ja ho fa) i afegeix el botó Revela.
7. **Validació**: `resolveHitsterAnswer` i `confirmHitsterRound` ja exigeixen que no sigui `answering`, de manera que passen a requerir la revelació.

## Risks / Trade-offs

- Pausa del deadline + pausa manual: si l'admin ja ha pausat abans del deadline, no s'ha de repausar; cal respectar `game.paused` i `timerPausedAt` (ja ho fa `hitsterTick`).
- Si Spotify falla en pausar: es conserva `playbackPauseError` i la ronda continua oberta.
- Sense cap tancament automàtic, una ronda pot quedar `answering` indefinidament; és la decisió intencionada (l'admin controla el ritme).
