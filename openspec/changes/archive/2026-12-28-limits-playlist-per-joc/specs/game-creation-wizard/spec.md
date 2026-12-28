## ADDED Requirements

### Requirement: Avís del rang de cançons al pas de playlist
El pas 2 SHALL mostrar, a sobre de la llista, un avís visible amb el rang de cançons del joc triat quan aquest en té («Només es mostren les playlists amb entre 25 i 90 cançons»), i SHALL indicar que es mostren totes les playlists quan el joc no en té. El rang SHALL sortir del catàleg de jocs, no d'un valor fix al client.

#### Scenario: Bingo
- **WHEN** l'organitzador arriba al pas 2 havent triat Bingo
- **THEN** veu l'avís amb el rang del Bingo i la llista només conté les playlists dins del rang

#### Scenario: Descobriment
- **WHEN** l'organitzador arriba al pas 2 havent triat Descobriment
- **THEN** l'avís diu que es mostren totes les playlists i la llista no n'amaga cap per mida

#### Scenario: Avís amb el filtre desactivat
- **WHEN** l'organitzador desmarca el checkbox del filtre
- **THEN** l'avís diu que el filtre és desactivat

#### Scenario: Rang configurat al servidor
- **WHEN** el servidor té `BINGO_MIN_PLAYLIST_SONGS` o `BINGO_MAX_PLAYLIST_SONGS` diferents dels per defecte
- **THEN** l'avís mostra aquests valors

### Requirement: La llista de playlists segueix el joc triat
El pas 2 SHALL carregar les playlists de Spotify segons el joc triat al pas 1, i SHALL tornar-les a carregar si l'organitzador torna enrere i canvia de joc.

#### Scenario: Canvi de joc
- **WHEN** l'organitzador tria Bingo, veu el pas 2, torna al pas 1, tria Descobriment i torna al pas 2
- **THEN** la llista es recarrega amb totes les playlists, mostrant l'indicador de càrrega mentre es carrega

#### Scenario: Mateix joc
- **WHEN** l'organitzador va i torna entre passos sense canviar de joc
- **THEN** no cal recarregar la llista

### Requirement: Cerca de playlists
El pas 2 SHALL mostrar a sobre de la llista un camp de cerca de text lliure que filtra les playlists pel nom i la descripció, sense distingir majúscules.

#### Scenario: Cerca
- **WHEN** l'organitzador escriu text al camp de cerca
- **THEN** la llista només conté les playlists el nom o la descripció de les quals el contenen, i el camp no perd el focus

### Requirement: Filtre de quantitat activable
Quan el joc té rang, a la dreta del camp de cerca SHALL haver-hi un checkbox amb el rang («Filtre 25–90»), activat per defecte, i el filtre actiu SHALL ser visible. El checkbox SHALL controlar només la visibilitat: activat amaga les playlists de fora de rang, desactivat les mostra totes. Quan el joc no té rang, el checkbox NO SHALL aparèixer.

#### Scenario: Filtre per quantitat activat
- **WHEN** el joc té rang i el checkbox està marcat
- **THEN** només es mostren les playlists dins del rang, i el checkbox mostra el rang

#### Scenario: Filtre desactivat
- **WHEN** l'organitzador desmarca el filtre
- **THEN** es mostren també les playlists de fora de rang; les de més del màxim es poden triar i les de menys del mínim apareixen desactivades amb el motiu

#### Scenario: Joc sense rang
- **WHEN** el joc és Descobriment
- **THEN** no hi ha checkbox de filtre i la cerca funciona igualment

### Requirement: Avís del sorteig al Bingo
Quan l'organitzador tria al Bingo una playlist amb més cançons que el màxim, el pas 2 SHALL avisar que se'n triaran el màxim a l'atzar, amb el valor del servidor.

#### Scenario: Playlist de més del màxim
- **WHEN** l'organitzador tria una playlist de 300 cançons al Bingo
- **THEN** veu l'avís «Se'n triaran 90 a l'atzar» i pot crear la sala

#### Scenario: Playlist dins del rang
- **WHEN** tria una playlist de 40 cançons
- **THEN** no hi ha cap avís de sorteig

## MODIFIED Requirements

### Requirement: Selecció de la playlist
El pas 2 SHALL mostrar les playlists de Spotify de l'organitzador que correspon al joc triat i exigir-ne una de seleccionada. Les playlists amb menys cançons de les que necessita la configuració triada SHALL aparèixer desactivades amb el motiu.

#### Scenario: Playlist compatible
- **WHEN** l'organitzador selecciona una playlist amb prou cançons per a la configuració
- **THEN** el botó de crear la sala s'activa

#### Scenario: Playlist massa curta per a la graella
- **WHEN** una playlist té menys cançons que columnes o que caselles per cartró
- **THEN** apareix desactivada amb un missatge que indica el mínim necessari

#### Scenario: Sense playlists
- **WHEN** l'organitzador no té cap playlist a Spotify (o cap compleix el rang del joc)
- **THEN** el pas 2 mostra un missatge explicatiu, que recorda el rang quan n'hi ha, i no permet crear la sala
