# bingo-card-generation Specification

## Purpose

Generació dels cartrons de bingo a partir de la playlist, a l’estil del bingo de 90 boles: columnes per rangs de números i 5 cançons per fila.

## Requirements

### Requirement: Graella configurable
El cartró SHALL tenir el nombre de columnes, files i caselles amb cançó per fila indicats a la configuració de la partida; la resta de caselles són buides. Si la partida no en defineix, s'usen els valors per defecte: `BINGO_NUM_COLUMS` (9), `BINGO_NUM_ROWS` (3) i 5 caselles per fila. Tots els cartrons d'una partida SHALL tenir la mateixa graella.

#### Scenario: Valors per defecte
- **WHEN** la partida no té configuració
- **THEN** el cartró és de 3×9 amb 15 cançons

#### Scenario: Configuració de la partida
- **WHEN** la partida es configura amb 4 files, 8 columnes i 4 caselles per fila
- **THEN** cada cartró és de 4×8 amb 16 cançons i exactament 4 per fila

#### Scenario: Configuració invàlida
- **WHEN** el valor per defecte de l'entorn no és un enter positiu
- **THEN** s'usa el valor per defecte intern

#### Scenario: Cartró desat
- **WHEN** es recupera un cartró ja generat
- **THEN** es manté amb la graella amb què es va generar, encara que els valors per defecte hagin canviat

### Requirement: Rangs de números per columna
Les cançons es numeren de l’1 a N segons l’ordre de la playlist i SHALL repartir-se en rangs consecutius entre les columnes; cada columna només SHALL contenir cançons del seu rang, ordenades per número de dalt a baix.

#### Scenario: Repartiment desigual
- **WHEN** N no és divisible entre el nombre de columnes
- **THEN** les primeres columnes reben una cançó més

#### Scenario: Cançons insuficients
- **WHEN** la playlist té menys cançons que columnes
- **THEN** la generació falla amb un missatge explicatiu

### Requirement: Patró vàlid
El sistema SHALL escollir un patró aleatori de caselles ocupades que compleixi les caselles per fila configurades, com a mínim una cançó per columna activa i sense tantes caselles buides consecutives com files.

#### Scenario: Capacitat insuficient
- **WHEN** els rangs no tenen prou cançons per omplir el cartró
- **THEN** la generació falla amb un missatge explicatiu

#### Scenario: Fila plena
- **WHEN** les caselles per fila són iguals al nombre de columnes
- **THEN** totes les caselles del cartró tenen cançó

### Requirement: Estat inicial de les caselles
Cada casella SHALL tenir un identificador únic i la seva posició; les caselles amb cançó inclouen número, títol i artista.

#### Scenario: Cançons ja extretes
- **WHEN** el cartró es genera amb la partida en curs
- **THEN** les caselles amb cançons ja extretes es creen marcades
