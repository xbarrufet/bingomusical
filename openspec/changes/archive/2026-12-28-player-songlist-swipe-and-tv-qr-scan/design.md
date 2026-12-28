## Context

`public/app.js` és una SPA sense framework. `renderCard(id)` pinta el cartró; `songListView(id)` pinta la llista pública (polling 5 s, `GET /api/games/:id/songs`) però només per a Descobriment. El servidor ja desa `playlistDisplay` a `game_config` per a qualsevol joc, però `game-service.js` limita `/songs` a partides sense jugadors i el wizard només mostra les caselles per a Descobriment. `scanRoomQr(onCode)` només retorna el codi de sala i amb una partida `discovery` el flux d'unió acaba en l'error «no admet jugadors».

## Goals / Non-Goals

**Goals:** canvi cartró ↔ llista amb botó a bingo quan l'organitzador ho activa; QR de Descobriment escanejat des del player obre la llista sola.
**Non-Goals:** lletra al player (només la TV la mostra); botó d'escaneig dins del cartró; botó de cartró a la llista de Descobriment; canvis a la TV; canvis de BD.

## Decisions

- **Opció de l'organitzador** (decidit amb l'usuari): reaprofitar `playlistDisplay` també per a bingo, `show` fals per defecte. Alternativa descartada: llista sempre disponible, perquè revelaria la playlist sense que l'organitzador ho decideixi.
- **Servidor**: `/songs` deixa de requerir que la partida sigui sense jugadors; només exigeix `playlistDisplay.show`. S'usa la mateixa projecció `{ number, title, artist }`.
- **Visibilitat de la llista al client**: la vista de player ja rep la partida (`state.game`); s'hi exposa `playlistDisplay.show` perquè `renderCard` sàpiga si munta el swipe.
- **Capa a sobre**: la llista és una capa `position:fixed` sobre el cartró, que s'obre i es tanca amb un botó petit a dalt a la dreta. Es descarten el swipe (no fiable al navegador: xoca amb el gest «enrere» i no funciona amb ratolí) i el contenidor de dos panells amb `translateX` (les amplades en `100vw`/`200%` xocaven amb el `padding` i el `max-width` d'`#app`, que partien el cartró i generaven scroll horitzontal).
- **`#app` sense marges al cartró**: `body:has(.card-page) #app` anul·la `padding` i `max-width`, com ja es feia amb la pantalla de TV. Això corregeix també el retall lateral del cartró que ja hi havia abans d'aquest canvi.
- **Llista reutilitzable**: extreure de `songListView` una funció render+polling sobre un element; el polling del panell només corre mentre és visible.
- **Escaneig**: després de `scanRoomQr`, consultar `GET /api/games/:id?view=player`; si `gameType === 'discovery'`, obrir `songListView` (sense botó de cartró); si no, omplir el codi com ara.


## Risks / Trade-offs

- [Exposar la playlist a bingo] → només si l'organitzador ho activa; els camps exposats són els mateixos que a Descobriment (sense any, portada, URI ni ordre d'extracció).
- [`onlyDiscovered` a bingo] → «descobertes» = cançons ja extretes de la partida.
