# Proposal

## Why

La primera pantalla del wizard presenta variants com si fossin jocs independents, cosa que fa més difícil entendre quines opcions pertanyen a Bingo i quines a Hitster. Agrupar-les per joc i mostrar-ne les variants en un segon nivell farà la tria més clara tant a ordinador com a mòbil.

## What Changes

- Mostrar només dues opcions principals: Bingo i Hitster, amb els logos existents de `/public/icons`.
- En seleccionar Bingo, oferir «Cartró digital» i «Sense cartrons».
- En seleccionar Hitster, oferir «BSO» i «Hits»; «Hits» farà servir el comportament existent de Hitster Custom.
- No mostrar Hitster Musical en aquesta pantalla.
- Actualitzar la presentació del pas 1 perquè els noms dels jocs apareguin grans a la dreta dels logos i sense descripcions.
- Treure la top bar d'aquest pas i presentar «Nova Partida» amb Momo Trust Display, «Nova» en blanc i «Partida» en rosa, al costat del logo petit de Bingo Musical.
- Aplicar els roses de la proposta a les seleccions i als estats actius.
- Conservar les configuracions, validacions i passos posteriors associats a cada variant.

## Capabilities

### New Capabilities

### Modified Capabilities

- `game-creation-wizard`: reorganitza l'elecció del joc i de les seves variants i associa les opcions visibles amb els tipus de joc existents.

## Impact

- `public/js/admin/wizard.js` i els estils generals del wizard.
- Catàleg i configuració de jocs existents, només si cal exposar la correspondència entre les variants visibles i els seus tipus actuals.
- Logos `public/icons/bola_bingo_small.png` i `public/icons/grid_hitster_small.png`.
- El prototip visual de referència és `exploratory/game-creation-mockup.html`.
