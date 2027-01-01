## 1. Base

- [x] 1.1 Executar `npm test`, `npm run lint` i `npm run format:check` a la branca `unificar-revelado-rondas` i apuntar el resultat (verificació: tot en verd, 53 tests, 0 errors de lint).
- [x] 1.2 Desar la llista de lectures i escriptures amb `git grep -nE "revealed|hitsterOf\(.*\)\.status|extra\.hitster\.status" -- server scripts` (verificació: coincideix amb `design.md`; els fitxers extra s'afegeixen a la fase que correspongui).

## 2. Model de ronda

- [x] 2.1 A `server/rounds.js`: `startRound` rep `status` (per defecte `'answering'`) en lloc de `revealed` i desa `round.status`; `drawnItem` deriva `revealed` de `round.status`; afegir `normalizeRoundStatus(game)` idempotent i exportar-la (verificació: test unitari a `rounds-test` de `startRound` amb i sense `status: 'revealed'` i de la normalització de les tres formes antigues: `round.revealed`, `extra.hitster.status`, `game.revealed` a l'última ronda; reaplicar no canvia res).
- [x] 2.2 Cridar `normalizeRoundStatus` a `hydrateGame` (`repositories-common.js`) i a la càrrega de SQLite (`repositories-local.js`), i deixar de llegir `gameRow.revealed` (verificació: test que desa una partida amb el format antic, la recarrega i obté rondes amb `status` i sense `revealed`).
- [x] 2.3 `repositories-supabase.js`: deixar d'escriure `revealed` a `saveGame`; `scripts/check-supabase.js`: treure la comprovació de `games.revealed` (verificació: `git grep -n "revealed" -- server/db scripts/check-supabase.js` no mostra cap lectura ni escriptura de la columna).

## 3. Bingo i Descobriment

- [x] 3.1 `revealSong` posa `round.status = 'revealed'` i no toca `game.revealed`; `drawSong` no l'escriu; `bingo-service.js`, `discovery-service.js` i `hitster/game.js` treuen `revealed: false` de l'estat inicial; els tests que creen rondes ja revelades passen `status: 'revealed'` (verificació: `discovery-test`, `rounds-test` i `smarttv-test` actualitzats i en verd).
- [x] 3.2 `publicGame` envia `revealed` derivat de la ronda actual (fals sense ronda) (verificació: test que comprova `revealed` abans i després de `reveal` al Bingo).

## 4. Hitster

- [x] 4.1 Pujar el `status` a la ronda: `buildHitsterExtra` deixa de posar `status`, la ronda es crea en `answering`, i `finishHitsterRound`, el tick, `answerHitster`, la validació i la confirmació llegeixen/escriuen `round.status` (verificació: `git grep -n "hitsterOf(.*)\?\.status\|extra.hitster.status" -- server` buit; `hitster-bso-test`, `hitster-hits-test` i `hitster-round-completion-test` en verd).
- [x] 4.2 `game.js` (`hitsterView`) i `game-support.js`/`game-service.js` (`timerRuns`) passen a llegir `round.status` de la ronda, i `hitster.round.status` públic no canvia (verificació: els tests de Hitster comparen el JSON públic abans/després; a Hitster `revealed` passa a cert en revelar).

## 5. Lletres i neteja

- [x] 5.1 `lyricsPayload` comprova `last.status === 'answering'` (no revelada) en mode `after-reveal` (verificació: `lyrics-test` actualitzat amb rondes `status: 'revealed'`/`'answering'`, en verd; un cas nou comprova que una ronda `confirmed` també passa el filtre).
- [x] 5.2 Actualitzar els tests i fixtures que creen rondes amb `revealed` (`rounds-test`, `discovery-test`, `smarttv-test`, `lyrics-test`, `hitster-round-completion-test`) (verificació: `git grep -nw "revealed" -- scripts` només troba resultats que no siguin camps de ronda: noms de variable i `song.revealed` d'events).
- [x] 5.3 Comprovar manualment a la TV i al player: Bingo (revelar, control «Revela», lletra), Descobriment i Hitster BSO/Hits (revelar, validar, següent) (verificació: cap canvi visible respecte a abans).

## 6. Docs i tancament

- [x] 6.1 Actualitzar `docs/tecnic.md` (model de ronda amb `status`, taula `games` sense `revealed`, passos de `revealSong`) (verificació: `git grep -n "revealed" -- docs/tecnic.md` només descriu el camp públic derivat).
- [x] 6.2 Executar `npm test`, `npm run lint`, `npm run format:check` i `openspec validate unificar-revelado-rondas --strict` (verificació: tot en verd, sense errors).
