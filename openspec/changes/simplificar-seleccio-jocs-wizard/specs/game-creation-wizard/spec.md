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

### Requirement: Configuració del Bingo
Quan el joc és Bingo digital, el pas 1 SHALL permetre configurar Files, Columnes i Caselles amb selectors. Files SHALL oferir 2–5, Columnes 5–9 i Caselles 5–9; els valors per defecte del servidor SHALL continuar seleccionats si són dins d'aquests rangs.

#### Scenario: Valors inicials
- **WHEN** s'obre el pas 1 del Bingo digital
- **THEN** els selectors mostren els valors per defecte del servidor (3 files, 9 columnes i 5 caselles per fila)

#### Scenario: Opcions de Files
- **WHEN** l'organitzador obre el selector Files
- **THEN** només pot triar valors entre 2 i 5

#### Scenario: Opcions de Columnes i Caselles
- **WHEN** l'organitzador obre els selectors Columnes o Caselles
- **THEN** només pot triar valors entre 5 i 9

#### Scenario: Resum de la configuració
- **WHEN** l'organitzador canvia Files, Columnes o Caselles
- **THEN** es mostra el total de cançons per cartró (files × caselles per fila) sense dibuixar una previsualització del cartró

### Requirement: Validació de la configuració
El wizard SHALL impedir avançar al pas 2 si la configuració del Bingo digital no és vàlida. Cada camp invàlid SHALL marcar-se en vermell i mostrar un motiu.

#### Scenario: Caselles per fila superiors a les columnes
- **WHEN** Columnes és 5 i Caselles és 6
- **THEN** Caselles es marca en vermell, es mostra l'error corresponent i «Següent» queda desactivat

#### Scenario: Selecció dins dels rangs
- **WHEN** Files és entre 2 i 5, Columnes és entre 5 i 9 i Caselles és entre 5 i Columnes
- **THEN** la configuració numèrica és vàlida i «Següent» pot continuar si la resta de camps és vàlida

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

### Requirement: Configuració de la lletra al Bingo
La configuració de lletra del Bingo SHALL mostrar «Mostra lletra» a l'esquerra i «Quan es mostra la lletra?» a la dreta en una mateixa fila. Les opcions «Sempre» i «En revelar» SHALL ser ràdios i només es mostraran quan «Mostra lletra» estigui activat. El text «Mostra lletra» SHALL compartir la tipografia dels altres camps. No es mostrarà la nota sobre la descàrrega de lletres.

#### Scenario: Lletra activada
- **WHEN** «Mostra lletra» està activat
- **THEN** es mostren a la dreta els ràdios «Sempre» i «En revelar» sota la pregunta «Quan es mostra la lletra?» i es conserva el valor triat

#### Scenario: Lletra desactivada
- **WHEN** l'organitzador desactiva «Mostra lletra»
- **THEN** s'amaguen la pregunta i els ràdios, i la partida es configura sense lletra

### Requirement: Botó Següent del wizard
El botó «Següent» del pas 1 SHALL fer servir el rosa de marca i una vora visible, mantenint diferenciable l'estat desactivat.

#### Scenario: Botó actiu
- **WHEN** la configuració és vàlida
- **THEN** «Següent» es mostra en rosa amb vora visible

#### Scenario: Botó desactivat
- **WHEN** la configuració és invàlida
- **THEN** «Següent» continua desactivat i visualment diferenciat
