# Design

## Context

`public/app.js` defineix `openTvScreen` (`window.open` amb `popup=yes` a `/?screen=<id>`) i `screenUrl`. Es crida des del wizard en crear la partida (obre la finestra abans del `fetch` per esquivar el bloqueig de *popups* i després la redirigeix), des de `startKaraoke` (`public/karaoke.js`) i des dels botons `#open-screen` de 5 vistes d'administració (wizard pas 3, Bingo/Descobriment, Hitster, Karaoke i la vista antiga d'un sol joc).

La TV vinculada (`/smarttv`, `smartTvView`) crea una sessió amb `POST /api/tv/sessions`, mostra un codi i espera que l'organitzador l'enviï a `POST /api/games/<id>/tv/pair` (`pairTvDialog`); després usa la mateixa `screenView`. L'estat de la sessió es desa a `localStorage` (`bingo-tv-session`). La ruta `/?screen=<id>` és pública i es manté.

## Goals / Non-Goals

**Goals:**
- Una sola via per mostrar la pantalla: una pestanya `/smarttv` vinculada, ja sigui amb un clic («Llençar SmartTV») o amb el codi («Vincular TV»).
- Eliminar `window.open` automàtic en crear la partida i el botó «Obrir pantalla».

**Non-Goals:**
- Canvis de backend, API o dades.
- Canviar la vista de la TV, la vinculació manual o `/?screen=<id>`.

## Decisions

- **Autovinculació amb `postMessage` entre finestres del mateix origen.** El botó fa `window.open('/smarttv?autopair=1', '_blank')` dins del gest de clic (no el bloqueja el navegador). La pestanya, un cop té el codi de la seva sessió, fa `window.opener.postMessage({ type: 'tv-pair-code', code }, location.origin)`. L'opener escolta `message`, accepta només si `event.origin === location.origin` i `event.source === <finestra oberta>`, i crida `POST /api/games/<id>/tv/pair` amb el codi, la mateixa operació que «Vincular TV». No cal cap endpoint nou: l'autorització continua sent la de l'amfitrió.
- **`sessionStorage` amb `autopair`.** La clau `bingo-tv-session` es llegeix i s'escriu a `sessionStorage` quan hi ha `autopair`, de manera que la pestanya no reutilitza la vinculació d'una altra TV al mateix navegador ni la trepitja.
- **Degradació.** Sense `window.opener` o si la vinculació falla, la pestanya es comporta com una TV normal (mostra el codi) i «Vincular TV» continua disponible.
- **Només Admin PC.** El botó no es mostra a `/admin/mobile`, com abans «Obrir pantalla».
- **Eliminar `openTvScreen` i `tvWindow`**; es manté `screenUrl` només si segueix en ús.

**Alternatives descartades:**
- Reutilitzar `/?screen=<id>` sense vinculació: no té controls de TV i és la via que s'elimina.
- Endpoint nou al servidor (vinculació directa o *token* d'un sol ús): afegeix superfície d'atac i backend per resoldre un cas que el `postMessage` cobreix sense canvis.
- Llegir el codi de `localStorage` des de l'opener: depèn de carreres amb sessions antigues.

## Risks / Trade-offs

- Si l'organitzador tanca el panell abans que la pestanya enviï el codi, la vinculació automàtica no es fa: es mostra el codi i es vincula a mà.
- Un `postMessage` mal dirigit podria exposar el codi: s'envia només a `location.origin` i el codi caduca ràpidament.
- No hi ha infraestructura de proves de navegador: la verificació d'`autopair` és manual.
