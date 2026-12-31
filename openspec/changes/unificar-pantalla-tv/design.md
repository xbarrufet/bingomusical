# Design

## Context

- `screenView` (`public/js/screen/screen.js`) serveix Bingo, Descobriment i Karaoke; `hitsterScreenView` (`hitster-screen.js`) és una segona implementació per a Hitster BSO/Custom. Totes dues pinten `screen-layout` > `screen-status` (esquerra) + `screen-qr` (dreta), així que el CSS ja és en bona part comú.
- Els botons viuen a `tv-controls.js` (mode `panel`), amb els endpoints fixats (`draw`, `reveal`); Hitster té els seus botons i handlers propis amb `hitster/round` i `hitster/reveal`.
- `adminConsoleFrame` ja és el precedent de «marc comú + bloc específic per joc».
- «Dades OK» no bloqueja res: `confirmHitsterRound` no depèn de `review.confirmed`. Treure-la de la TV no canvia el flux.
- Les línies llargues i les closures grans de `screen.js` fan costós qualsevol canvi; els tests de frontend existents cobreixen només part de la TV.
- `validar-dades-hitster-custom` és complet però no arxivat; no hi ha spec principal de `hitster-custom-data-review` sobre la qual fer un delta.

## Goals / Non-Goals

**Goals:**
- Una sola TV amb un adaptador petit per joc; afegir un joc nou és escriure un adaptador.
- Reduir duplicació i densitat als fitxers tocats sense canviar el comportament visible, tret del que descriu l'spec.

**Non-Goals:**
- Lletra a Hitster: ara `lyricsMode` és `off` per a tots els Hitster i `lyricsPayload` llegeix `game.drawn`, que les rondes no omplen. Es farà en un canvi posterior; l'adaptador de Hitster ja té el seu lloc a `renderExtra`.
- Karaoke (`karaoke*` a `screen.js`, flux de cua, `karaoke/play`) no es toca ni s'integra.
- Reformatar la resta del repo.
- Canviar la consola d'administració o el flux dels jugadors.
- Redissenyar visualment la TV més enllà d'alinear zones.

## Decisions

1. **Adaptador per joc.** Cada adaptador exporta: `accepts players` (bool), `renderPrompt(data)` (zona superior abans de revelar), `renderSolution(data)` (dades per a la fitxa comuna), `renderExtra(data)` (zona inferior), `actions` (endpoints de start/pause/resume/reveal/next) i `labels` («Nova cançó»/«Nova pregunta»). Alternativa: `if (gameType)` escampats pel shell, descartada perquè manté el problema actual.
2. **Shell a `public/js/screen/shell.js`.** Pinta l'estructura, el QR/placeholder, la llista de jugadors, el botó d'inici, la fitxa comuna i el polling, i delega a l'adaptador. `adapters/bingo.js` cobreix Bingo i Descobriment (amb la llista de números, la llista de cançons i la lletra); `adapters/hitster.js` cobreix BSO i Custom. `screenView` tria: Karaoke va a `karaoke-screen.js` (el seu codi extret de l'antic `screenView`, sense les branques de Bingo/Descobriment i reutilitzant les peces comunes) i la resta al shell.
3. **Botons: `tv-controls.js` rep el mapa d'accions.** En lloc de `post('draw')` fix, usa `adapter.actions`. Es manté el mode `panel` i la navegació amb comandament. Alternativa: botons propis de Hitster, descartada per duplicar.
4. **Fitxa revelada comuna**: unifica `fitSong` i `fitSolution` en una sola funció d'ajust de text.
5. **Treure la revisió de dades de la TV.** S'esborren `paintReview`, el formulari i els handlers de `hitster-screen.js`. Els endpoints `hitster/data/*` es conserven per a l'administració. Els tests de TV que cobrien la revisió passen a cobrir que no hi és.
6. **Refactor de densitat.** Les closures de `screenView` passen a mòduls amb funcions petites (`qr.js`, `lyrics-view.js`, `played-grid.js`, `fit.js`); les plantilles HTML passen a funcions de plantilla multilínia. Format només als fitxers tocats; els commits de format pur s'afegeixen a `.git-blame-ignore-revs`.
7. **Fase derivada al client.** El shell demana a l'adaptador la fase (`lobby` o `playing`) en lloc de mirar només `status`. Bingo i Hitster: `lobby` quan `status === 'lobby'`. Descobriment comença en `playing`; la seva sala d'espera és «`playing` i cap cançó sortejada», i el seu botó d'inici crida `draw`. No cal cap canvi de servidor.
8. **Columna dreta en joc per adaptador.** La sala d'espera és comuna; durant la partida la columna dreta és de cada joc (`sideHtml`/`paintSide`): graella de números (Bingo/Descobriment) o targetes de resposta (Hitster). Els botons són comuns.
9. **CSS.** El shell reutilitza les classes existents. S'eliminen les regles `.hitster-screen-page` que feien un layout propi (columnes, QR, botons, solució i revisió de la TV) i les regles de les targetes de resposta passen a `.screen-players.is-answers`. El contenidor de la sala d'espera i el de la columna de joc són `display: contents`.
10. **Migració per fases**, amb la TV funcionant a cada pas: esborrar la revisió, botons comuns, shell amb Bingo i Hitster, i la zona inferior.

## Risks / Trade-offs

- [Regressions visuals sense tests de layout] → provar a mà a TV real/emulada cada fase (lobby, en joc, revelada, pausa, finalitzada) per a Bingo, Descobriment, BSO i Custom.
- [Trencar Karaoke en moure codi comú] → mantenir el seu camí intacte, executar `karaoke-test` i `karaoke-tv-logging-test` a cada fase.
- [Sense «Dades OK» a la TV l'organitzador ha d'anar a l'admin] → decisió explícita; l'estat pendent continua visible a l'administració.
- [Refactor gran en un sol PR] → fases amb commits separats i verificació a cada pas.

## Migration Plan

Sense canvis de dades ni d'API pública. Desplegament normal; es pot revertir per commit de fase. El client i el servidor es despleguen junts.

## Open Questions

- Format exacte del placeholder de Descobriment (text i icona), a decidir amb el disseny visual durant la implementació; no canvia l'spec.
