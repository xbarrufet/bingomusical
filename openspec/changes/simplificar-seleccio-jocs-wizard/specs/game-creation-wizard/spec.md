# Spec Delta

## MODIFIED Requirements

### Requirement: Catàleg de jocs
El pas 1 SHALL mostrar dues opcions principals: Bingo i Hitster. El Bingo SHALL estar disponible i seleccionat per defecte. El Hitster SHALL estar disponible i es podrà seleccionar.

#### Scenario: Jocs principals
- **WHEN** s'obre el pas 1
- **THEN** es mostren Bingo i Hitster com les dues opcions principals

#### Scenario: Joc per defecte
- **WHEN** s'obre el pas 1 d'una partida nova
- **THEN** Bingo apareix seleccionat i les seves variants són visibles

#### Scenario: Seleccionar Hitster
- **WHEN** l'organitzador selecciona Hitster
- **THEN** Hitster queda seleccionat i es mostren les seves variants

### Requirement: Opció Hitster BSO al wizard
Quan l'organitzador selecciona Hitster i després BSO, el wizard SHALL activar el mode existent `hitster-bso` i SHALL conservar el seu flux de configuració i creació.

#### Scenario: Seleccionar BSO
- **WHEN** l'organitzador selecciona Hitster i l'opció BSO
- **THEN** s'activa Hitster BSO i es mostren les seves opcions específiques

#### Scenario: Bingo continua per defecte
- **WHEN** s'obre un wizard nou
- **THEN** Bingo continua seleccionat per defecte

## ADDED Requirements

### Requirement: Variants de Bingo i Hitster
El pas 1 SHALL mostrar les variants corresponents al joc principal seleccionat: «Cartró digital» i «Sense cartrons» per a Bingo; «BSO» i «Hits» per a Hitster. «Sense cartrons» SHALL fer servir el mode existent Descobriment, i «Hits» SHALL fer servir el mode existent Hitster Custom. Hitster Musical SHALL quedar fora de les opcions visibles.

#### Scenario: Variants de Bingo
- **WHEN** Bingo és el joc principal seleccionat
- **THEN** es mostren «Cartró digital» i «Sense cartrons» i no es mostren opcions de Hitster

#### Scenario: Seleccionar Sense cartrons
- **WHEN** l'organitzador selecciona «Sense cartrons»
- **THEN** s'activa el comportament existent de Descobriment i la seva configuració de límit de cançons

#### Scenario: Variants de Hitster
- **WHEN** Hitster és el joc principal seleccionat
- **THEN** es mostren «BSO» i «Hits» i no es mostren opcions de Bingo

#### Scenario: Seleccionar Hits
- **WHEN** l'organitzador selecciona «Hits»
- **THEN** s'activa el comportament existent de Hitster Custom, inclosa la tria de playlist i la verificació de cançons

#### Scenario: Hitster Musical no visible
- **WHEN** l'organitzador veu les opcions de Hitster
- **THEN** Hitster Musical no apareix com a opció

### Requirement: Presentació de les opcions principals
El pas 1 SHALL ometre la top bar, mostrar «Nova Partida» amb la tipografia Momo Trust Display («Nova» en blanc i «Partida» en rosa) al costat del logo petit de Bingo Musical, i presentar les opcions principals amb accents roses. Les opcions SHALL mostrar el logo corresponent a `/public/icons/bola_bingo_small.png` o `/public/icons/grid_hitster_small.png`, amb el nom gran a la seva dreta i sense descripció.

#### Scenario: Opcions de joc a escriptori
- **WHEN** es mostra el pas 1 en una pantalla d'escriptori
- **THEN** no hi ha top bar, el títol i el logo petit de marca segueixen l'estil descrit, i Bingo i Hitster apareixen amb accents roses, logo a l'esquerra i nom gran a la dreta sense text descriptiu

#### Scenario: Opcions de joc a mòbil
- **WHEN** es mostra el pas 1 en una pantalla mòbil
- **THEN** els logos, noms i variants es poden veure i seleccionar sense desplaçament horitzontal
