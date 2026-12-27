# bingo-card-generation Specification

## Purpose

Generació dels cartrons de bingo a partir de la playlist, a l’estil del bingo de 90 boles: columnes per rangs de números i 5 cançons per fila.

## Requirements

### Requirement: Graella configurable
El cartró SHALL tenir `BINGO_NUM_COLUMS` columnes (per defecte 9) i `BINGO_NUM_ROWS` files (per defecte 3), amb exactament 5 cançons per fila; la resta de caselles són buides.

#### Scenario: Valors per defecte
- **WHEN** no hi ha configuració
- **THEN** el cartró és de 3×9 amb 15 cançons

#### Scenario: Configuració invàlida
- **WHEN** el valor no és un enter positiu
- **THEN** s’usa el valor per defecte

### Requirement: Rangs de números per columna
Les cançons es numeren de l’1 a N segons l’ordre de la playlist i SHALL repartir-se en rangs consecutius entre les columnes; cada columna només SHALL contenir cançons del seu rang, ordenades per número de dalt a baix.

#### Scenario: Repartiment desigual
- **WHEN** N no és divisible entre el nombre de columnes
- **THEN** les primeres columnes reben una cançó més

#### Scenario: Cançons insuficients
- **WHEN** la playlist té menys cançons que columnes
- **THEN** la generació falla amb un missatge explicatiu

### Requirement: Patró vàlid
El sistema SHALL escollir un patró aleatori de caselles ocupades que compleixi 5 per fila, com a mínim una cançó per columna activa i sense tantes caselles buides consecutives com files.

#### Scenario: Capacitat insuficient
- **WHEN** els rangs no tenen prou cançons per omplir el cartró
- **THEN** la generació falla amb un missatge explicatiu

### Requirement: Estat inicial de les caselles
Cada casella SHALL tenir un identificador únic i la seva posició; les caselles amb cançó inclouen número, títol i artista.

#### Scenario: Cançons ja extretes
- **WHEN** el cartró es genera amb la partida en curs
- **THEN** les caselles amb cançons ja extretes es creen marcades
