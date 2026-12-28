# game-creation-wizard Specification

## Purpose

Flux guiat d'una sola pantalla perquè l'organitzador triï el joc i la seva configuració, la playlist de Spotify i inici la partida, deixant la porta oberta a nous jocs.

## Requirements

### Requirement: Wizard de creació en tres passos
El botó "Nova Partida" SHALL obrir un assistent d'una sola pantalla amb tres passos consecutius: (1) joc i configuració, (2) llista de Spotify, (3) inici del joc. L'assistent SHALL indicar el pas actual i SHALL permetre tornar enrere entre els passos 1 i 2 sense perdre les opcions triades.

#### Scenario: Obrir el wizard
- **WHEN** un organitzador autenticat amb Spotify connectat prem "Nova Partida"
- **THEN** s'obre el pas 1 i no es crea cap sala encara

#### Scenario: Tornar enrere
- **WHEN** l'organitzador és al pas 2 i prem "Enrere"
- **THEN** torna al pas 1 amb el joc i la configuració que havia triat

#### Scenario: Pas 3 sense tornada
- **WHEN** la sala ja s'ha creat i es mostra el pas 3
- **THEN** no hi ha cap acció per tornar als passos 1 i 2

### Requirement: Catàleg de jocs
El pas 1 SHALL mostrar els jocs de l'app. El Bingo SHALL estar disponible i seleccionat per defecte. El Hitster SHALL mostrar-se com a no disponible ("Aviat") i no es pot seleccionar.

#### Scenario: Joc per defecte
- **WHEN** s'obre el pas 1
- **THEN** el Bingo apareix seleccionat i el Hitster apareix desactivat

#### Scenario: Joc no disponible
- **WHEN** l'organitzador intenta seleccionar el Hitster
- **THEN** la selecció no canvia i el botó "Següent" continua actiu per al Bingo

### Requirement: Configuració del Bingo
Quan el joc és Bingo, el pas 1 SHALL permetre configurar el nombre de files, el nombre de columnes i el nombre de caselles amb cançó per fila. Els valors inicials SHALL ser 3 files, 9 columnes i 5 caselles per fila (o els valors per defecte configurats al servidor).

#### Scenario: Valors inicials
- **WHEN** s'obre el pas 1 del Bingo
- **THEN** els tres camps mostren 3, 9 i 5

#### Scenario: Resum de la graella
- **WHEN** l'organitzador canvia qualsevol dels tres valors
- **THEN** es mostra el total de cançons per cartró (files × caselles per fila) i una previsualització de la graella

### Requirement: Validació de la configuració
El wizard SHALL impedir avançar al pas 2 si la configuració del Bingo no és vàlida: files i columnes dins dels límits permesos, caselles per fila entre 1 i el nombre de columnes, i total de cançons per cartró (files × caselles per fila) com a mínim igual al nombre de columnes. Cada camp invàlid SHALL mostrar un missatge que n'expliqui el motiu.

#### Scenario: Caselles per fila superiors a les columnes
- **WHEN** les columnes són 5 i les caselles per fila són 6
- **THEN** es mostra un error al camp i "Següent" queda desactivat

#### Scenario: Cartró massa petit
- **WHEN** hi ha 1 fila, 9 columnes i 5 caselles per fila
- **THEN** es mostra que el cartró no pot cobrir totes les columnes i "Següent" queda desactivat

#### Scenario: Valor no numèric
- **WHEN** un camp queda buit o no és un enter
- **THEN** el camp es marca com a invàlid i "Següent" queda desactivat

### Requirement: Selecció de la playlist
El pas 2 SHALL mostrar les playlists de Spotify de l'organitzador i exigir-ne una de seleccionada. Les playlists amb menys cançons de les que necessita la configuració triada, o fora dels límits de mida de playlist, SHALL aparèixer desactivades amb el motiu.

#### Scenario: Playlist compatible
- **WHEN** l'organitzador selecciona una playlist amb prou cançons per a la configuració
- **THEN** el botó de crear la sala s'activa

#### Scenario: Playlist massa curta per a la graella
- **WHEN** una playlist té menys cançons que columnes o que caselles per cartró
- **THEN** apareix desactivada amb un missatge que indica el mínim necessari

#### Scenario: Sense playlists
- **WHEN** l'organitzador no té cap playlist a Spotify
- **THEN** el pas 2 mostra un missatge explicatiu i no permet crear la sala

### Requirement: Creació de la sala en passar al pas 3
En confirmar el pas 2 el sistema SHALL crear la sala amb el joc, la configuració i la playlist triats i mostrar el pas 3 a la mateixa pantalla, amb el codi de sala, els jugadors connectats i el botó d'inici. La pantalla de joc d'una sala encara en espera SHALL poder reobrir-se directament en el pas 3.

#### Scenario: Sala creada
- **WHEN** l'organitzador confirma el pas 2
- **THEN** es crea la sala, es mostra el codi de sala i la llista de jugadors, i el botó d'inici segueix la regla de jugadors connectats

#### Scenario: Error en crear la sala
- **WHEN** el servidor rebutja la creació
- **THEN** es mostra el missatge d'error al pas 2 i les opcions triades es mantenen

#### Scenario: Recarregar al pas 3
- **WHEN** l'organitzador recarrega la pàgina d'una sala en estat `lobby`
- **THEN** es torna a mostrar el pas 3 d'aquella sala

### Requirement: Adaptació a mòbil
El wizard SHALL ser utilitzable tant a l'entrada d'administració d'escriptori com a la mòbil, amb els tres passos a la mateixa pantalla.

#### Scenario: Entrada mòbil
- **WHEN** l'organitzador obre el wizard a `/admin/mobile`
- **THEN** els passos, els camps i la llista de playlists són accessibles sense desplaçament horitzontal
