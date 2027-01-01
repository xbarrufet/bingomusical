## Context

`game.rounds[]` és el model comú. El revelat hi està repartit: Bingo/Descobriment escriuen `game.revealed` i `round.revealed` (`revealSong`, `drawSong`, `startRound(... revealed)`), i Hitster escriu `round.extra.hitster.status` (`answering`/`revealed`) des de `finishHitsterRound`, sense tocar els altres dos. `publicGame` envia `revealed: game.revealed` i `drawnItem` envia `revealed: round.revealed`; el frontend del Bingo els fa servir (`tv-controls`, `played-grid`, `lyrics-zone`, `song-panel`, `adapters/bingo`), mentre que el de Hitster llegeix `hitster.round.status`. A Supabase, `games.revealed` és una columna i `rounds` és jsonb; a SQLite tot va dins el JSON `data`.

## Goals / Non-Goals

**Goals:**
- Una sola font de veritat del revelat, a la ronda, igual per a tots els jocs.
- Cap canvi visible als clients, llevat que `revealed` passa a ser cert a Hitster quan es revela.
- Partides desades amb el format antic continuen funcionant.

**Non-Goals:**
- Unificar `draw` i `round` ni la resta de l'estat propi de Hitster (`answers`, `solution`, `pauseRequestedAt`...), que continua a `extra.hitster`.
- Afegir la lletra a Hitster.
- Esborrar la columna `games.revealed`.

## Decisions

1. **`round.status` amb `answering | revealed | confirmed`.** És el vocabulari que Hitster ja fa servir i que ja veuen els seus clients (`confirmed` el posa `confirmHitsterRound`; només Hitster el fa servir). «Revelada» vol dir `status !== 'answering'`, que és el que ja comproven els clients. Alternativa descartada: mantenir un booleà `round.revealed` i fer que Hitster també l'escrigui; deixaria Hitster amb dos camps a sincronitzar.

2. **Hitster puja el `status`, no el duplica.** `extra.hitster.status` (`answering`, `revealed` o `confirmed`) s'elimina i tot el codi de Hitster (`hitster/rounds.js`, `game.js`, `game-support.js`, `game-service.js` amb `timerRuns`) llegeix `round.status` de la ronda que envolta `extra.hitster`. Les funcions que reben només `hitsterOf(round)` han de rebre també la ronda (o el `status`); ho resol cada tasca. `hitsterView` continua construint `hitster.round.status` des de `round.status`, de manera que el JSON públic és idèntic.

3. **`startRound` rep `status` (`'answering'` per defecte) en lloc de `revealed`.** Cap joc crea rondes ja revelades en producció (Descobriment també arrenca en `answering`); el paràmetre serveix per crear-ne als tests.

4. **Els camps públics es deriven.** `publicGame` envia `revealed = currentRound ? currentRound.status !== 'answering' : false` i `drawnItem` envia `revealed: round.status !== 'answering'`. El `game.revealed` actual és fals quan no hi ha cap ronda; la derivació també. Per a Hitster, `revealed` passa de sempre fals a cert en revelar; `played-grid` i `tv-controls` el fan servir però Hitster té adaptador propi i `drawn` buit, de manera que no hi ha efecte visible (s'ha de comprovar a les proves).

5. **Normalització en carregar, idempotent.** Una funció `normalizeRoundStatus(game)` (a `server/rounds.js`) recorre `game.rounds` i, per a cada ronda sense `status`, el calcula: `extra.hitster.status` si existeix; si no, `revealed` si `round.revealed` és cert (`confirmed` no existeix en el format antic de la ronda comuna: a Hitster es conserva l'estat antic, `confirmed` inclòs), o si és l'última ronda i `game.revealed` és cert; si no, `answering`. Després elimina `round.revealed`, `extra.hitster.status` i `game.revealed`. Es crida a `hydrateGame` (Supabase) i a la càrrega de SQLite. Alternativa descartada: migració SQL sobre les dades; és fràgil sobre jsonb i innecessària si el codi és capaç de llegir els dos formats. Una ronda que ja té `status` no es toca.

6. **Supabase: no es toca l'esquema.** `games.revealed` es deixa com és; el codi deixa de llegir-la a `hydrateGame` i d'escriure-la a `saveGame` (el valor per defecte `false` s'aplica). Això permet desplegar i fer rollback sense migració. `scripts/check-supabase.js` deixa de comprovar la columna. Esborrar-la seria un change posterior.

7. **`lyricsPayload` comprova `round.status !== 'answering'`.** Una sola línia; la política de lletres per a Hitster és d'un altre change.

## Risks / Trade-offs

- **[Rollback del codi amb partides ja desades en el format nou]** → El codi antic no veuria `round.revealed` i tindria les rondes com a no revelades. Acceptat: són partides de curta durada; es documenta. No hi ha migració de dades que revertir.
- **[Lectura de `extra.hitster.status` que s'oblida]** → A Hitster tornaria `undefined` i la ronda semblaria no estar en `answering`. Es mitiga amb una cerca final de `hitsterOf(...).status`/`.status` sobre `extra.hitster` i amb els tests de Hitster (BSO, Hits, round-completion, screen) en verd.
- **[`revealed` públic a Hitster passa a cert]** → Només té efecte si algun client ho llegeix per a Hitster; la revisió del frontend indica que no, i es verifica manualment a TV i player.
- **[Partides en curs durant el desplegament]** → La normalització fa que les partides desades amb el format antic es carreguin bé; una partida en memòria d'una instància vella no es veu afectada.

## Migration Plan

1. Desplegar el codi. No cal cap migració SQL: SQLite i Supabase normalitzen en carregar.
2. Comprovar una partida Bingo, una de Descobriment i una de Hitster BSO/Hits: revelar i veure que el control «Revela» i el resum de la TV funcionen.
3. La columna `games.revealed` queda sense ús; es pot esborrar en un change posterior.

## Open Questions

(cap)
