# Proposal

## Why

Començar la cançó en un punt aleatori (seek) dona errors i problemes a Spotify. Reproduir sempre des de l'inici és més fiable, però ja no garanteix que en 25 segons hi hagi un fragment reconeixible; per això la cançó ja no s'ha d'aturar definitivament al `deadline`, sinó pausar-se i poder-se reprendre, i la revelació passa a ser una acció explícita de l'administrador.

## What Changes

- **BREAKING**: s'elimina el punt d'inici aleatori de Hitster; la reproducció comença sempre al principi de la pista (`startOffsetMs` desapareix de la ronda i de la vista).
- En assolir els segons configurats (25 per defecte) la cançó es **pausa**, però la ronda no es tanca ni es revela.
- Una ronda ja no es tanca automàticament quan tots els jugadors han respost (retirada de la finalització anticipada).
- L'administrador (i la TV vinculada) pot **reprendre** la reproducció després de la pausa i continuar escoltant la cançó.
- Nou botó **Revela** (com a Bingo) a Admin i TV per mostrar la informació de la cançó i tancar les respostes; no cal que la cançó estigui en pausa.
- No es pot passar a la cançó següent (Nova pregunta) fins que la ronda actual s'ha revelat.

## Capabilities

### New Capabilities
- `hitster-round-reveal`: revelació explícita de la ronda Hitster (botó Revela) i bloqueig de la cançó següent fins que s'ha revelat.

### Modified Capabilities
- `hitster-bso-playback`: reproducció sempre des de l'inici; pausa al deadline en lloc d'aturar/revelar; es pot reprendre.
- `hitster-round-completion`: la ronda ja no es tanca quan tots han respost; el tancament passa a ser per revelació.

## Impact

- Backend: `server/services/hitster/rounds.js` (offset, `hitsterTick`, `finishHitsterRound`, `answerHitster`, nova acció de revelació), `server/services/hitster/questions.js` (`hitsterStartOffset`), `server/game.js` (vista), `server/routes/games.js` (acció `hitster/reveal`), pause/resume a `game-service.js`.
- Frontend: `public/js/admin/hitster-admin.js`, TV (`public/js/screen/tv-controls.js`) i player (estat de ronda/comptador).
- Tests: `scripts/hitster-round-completion-test.js`, `hitster-bso-domain-test.js`, `game-service-exports-test.js`, `spotify-playback-test.js`.
