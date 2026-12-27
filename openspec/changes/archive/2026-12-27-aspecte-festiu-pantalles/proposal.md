# Proposal

## Why

La pantalla d'inici ja té un aspecte festiu amb la imatge de fons (`bingo_background.jpeg`), però les pantalles de control, jugador i TV mantenen un fons fosc genèric. L'experiència visual és incoherent i poc d'ambient de festa, sobretot a la TV, que veu tothom.

## What Changes

- La imatge de fons de la marca s'aplica a les pantalles de **control** (preparació de sala i control de partida), **jugador** (entrada a la sala i espera) i **TV**.
- Cada pantalla porta una capa fosca per mantenir la llegibilitat del text i dels panells sobre la imatge.
- Retoc festiu de colors, brillantors i panells (vidre translúcid, accent llima) coherent amb la pantalla d'inici.
- La TV es veu des de lluny: es prioritza el contrast i la mida del text sobre la decoració.
- El cartró del jugador manté la seva llegibilitat: les caselles i la graella continuen opaques.
- La imatge s'afegeix al *precache* dels service workers d'admin i jugador.

## Capabilities

### New Capabilities
- `festive-screens`: aspecte visual festiu (fons de marca, capa de contrast i estil de panells) de les pantalles de control, jugador i TV.

### Modified Capabilities

## Impact

- `public/styles.css`: regles de fons per `.setup-page`, `.admin-page`, `.mobile-page`, `.screen-page`, `.card-page` i panells.
- `public/admin-sw.js` i `public/player-sw.js`: afegir `/imgs/bingo_background.jpeg` al precache i pujar la versió de la cache.
- Cap canvi de comportament, d'API ni de dades. Potser pocs retocs de marcatge a `public/app.js` si cal una classe per pantalla.
