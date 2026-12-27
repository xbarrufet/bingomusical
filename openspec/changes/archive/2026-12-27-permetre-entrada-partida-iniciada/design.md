# Design

## Context

El handler `join` de `server/routes/games.js` ja resol el jugador per id, per índex `pN` o per nom, i `createCard` (`server/game.js`) ja crea les caselles marcades si el número és a `game.drawn`. Avui, però, una partida `playing` rebutja qui no té cartró (409) i només deixa recuperar per nom qui ja en té. Vegeu proposal.md per la motivació.

## Goals / Non-Goals

**Goals:**
- Cobrir els dos escenaris (nom nou / nom existent) amb el mínim canvi al handler.
- Cartró nou o original sempre amb les cançons ja extretes marcades.

**Non-Goals:**
- No s’admeten entrades en partides `finished`.
- No es canvia el flux de `lobby`, la presència ni el marcatge.
- No s’afegeix autenticació addicional del jugador (PIN, etc.).

## Decisions

- **Eliminar el 409 de “partida començada” i generar el cartró dins `join`.** Alternativa: endpoint separat de “late join”; descartat perquè el client ja usa `join` i el contracte és el mateix.
- **Recuperació per nom també per a jugadors sense cartró.** Es tracta com a nom existent: se li genera el cartró. Evita deixar un jugador preconfigurat bloquejat.
- **Sincronitzar marques en recuperar.** Per a un cartró existent es marca `marked = marked || drawn(number)`, així una cançó extreta mentre era fora queda marcada sense perdre marques manuals.
- **Límit de 40 jugadors** s’aplica igual; es retorna 409 explícit en lloc del 400 genèric actual.
- **Nou `joinToken` en recuperar per nom**, tal com ja fa el codi, perquè només un dispositiu per jugador sigui vàlid.

## Risks / Trade-offs

- [Qui coneix o endevina un nom pot prendre la sessió d’aquell jugador i expulsar-lo (el seu token queda invalidat)] → Acceptat per requisit explícit; mitigació futura possible: confirmació de l’organitzador o PIN per jugador.
- [Dos jugadors reals amb el mateix nom comparteixen cartró] → Es mostra el nom triat a Admin; l’organitzador pot demanar-ne un altre abans de començar.
- [Escriptura concurrent de `saveGame` entre `join` i `draw`] → El model actual ja desa la partida sencera; risc preexistent, no s’empitjora.
