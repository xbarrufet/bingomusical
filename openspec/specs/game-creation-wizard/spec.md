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

### Requirement: Opció Hitster BSO al wizard
El pas 1 del wizard SHALL mostrar `Hitster BSO` com a joc disponible i SHALL permetre seleccionar-lo sense canviar el comportament dels altres jocs.

#### Scenario: Selecció del joc
- **WHEN** l’organitzador obre el pas 1 i selecciona Hitster BSO
- **THEN** Hitster BSO queda seleccionat i es mostren les seves opcions específiques

#### Scenario: Bingo per defecte
- **WHEN** s’obre un wizard nou
- **THEN** Bingo continua seleccionat per defecte

### Requirement: Configuració de Hitster BSO al wizard
Quan el joc és Hitster BSO, el pas 1 SHALL permetre triar `Basic` i els segons de reproducció, amb `Basic` i 25 segons com a valors inicials.

#### Scenario: Valors inicials
- **WHEN** l’organitzador selecciona Hitster BSO
- **THEN** veu dificultat `Basic` i durada de 25 segons

#### Scenario: Dificultat Expert
- **WHEN** l’organitzador veu la dificultat `Expert`
- **THEN** apareix desactivada o identificada com a no disponible i no es pot enviar com a configuració activa

#### Scenario: Durada invàlida
- **WHEN** l’organitzador introdueix una durada buida, no numèrica o no positiva
- **THEN** el wizard mostra un error i impedeix avançar

### Requirement: Pas de font del catàleg Hitster
Quan el joc és Hitster BSO, el pas 2 SHALL informar que s’utilitzarà tot el catàleg Hitster actiu i SHALL permetre crear la sala sense seleccionar cap playlist.

#### Scenario: Catàleg disponible
- **WHEN** el catàleg Hitster conté almenys una entrada activa
- **THEN** el pas 2 mostra el nombre o la disponibilitat del catàleg i permet crear la sala

#### Scenario: Catàleg buit
- **WHEN** el catàleg Hitster no té cap entrada activa
- **THEN** el pas 2 mostra un error explicatiu i no permet crear la sala

#### Scenario: No es mostren playlists
- **WHEN** l’organitzador està al pas 2 de Hitster BSO
- **THEN** no es mostra la llista de playlists de Spotify ni se n’exigeix cap selecció

### Requirement: Creació de la sala Hitster BSO
En confirmar el pas 2 de Hitster BSO, el wizard SHALL crear una sala amb la configuració triada i mostrar el pas 3 amb el codi i els jugadors connectats.

#### Scenario: Sala creada
- **WHEN** l’organitzador confirma Hitster BSO amb un catàleg no buit
- **THEN** es crea una sala en estat `lobby` amb `gameType: hitster-bso` i es mostra el pas 3

#### Scenario: Recarregar la sala
- **WHEN** l’organitzador recarrega una sala Hitster BSO en estat `lobby`
- **THEN** el wizard es reobre en el pas 3 amb la configuració i els jugadors conservats

### Requirement: Configuració del límit de Descobriment
Quan es tria Descobriment, el pas 1 SHALL mostrar una casella per limitar el nombre de cançons i un camp numèric associat. La casella SHALL estar marcada inicialment i el camp SHALL mostrar el màxim de boles configurat al servidor.

#### Scenario: Valors inicials
- **WHEN** l’organitzador selecciona Descobriment
- **THEN** veu la casella del límit marcada i el camp amb el màxim de boles configurat

#### Scenario: Límit activat
- **WHEN** la casella del límit està marcada
- **THEN** el camp numèric està habilitat i la partida es crea amb el valor introduït

#### Scenario: Límit desactivat
- **WHEN** l’organitzador desmarca la casella del límit
- **THEN** el camp numèric queda deshabilitat i la partida es crea sense límit de cançons

#### Scenario: Valor invàlid
- **WHEN** el límit està marcat i el camp és buit, no és un enter o és menor que 1
- **THEN** el wizard mostra un error al camp i impedeix crear la partida

#### Scenario: Tornar al pas de configuració
- **WHEN** l’organitzador avança al pas de playlist i torna al pas 1
- **THEN** es conserven l’estat de la casella i el valor del camp

### Requirement: Temps per cançó opcional
Quan el joc és Bingo o Descobriment, el pas 1 SHALL mostrar un camp opcional «Temps per cançó» en segons, buit per defecte. Si té valor, la partida es crea amb aquest temps per cançó; si és buit, es crea sense temps.

#### Scenario: Valor per defecte
- **WHEN** l'organitzador selecciona Bingo o Descobriment
- **THEN** el camp «Temps per cançó» apareix buit i es pot avançar sense omplir-lo

#### Scenario: Temps informat
- **WHEN** l'organitzador escriu 30 al camp i crea la sala
- **THEN** la partida es crea amb un temps de 30 segons per cançó

#### Scenario: Valor invàlid
- **WHEN** el camp no és buit i no és un enter entre 1 i 600
- **THEN** el wizard mostra un error al camp i impedeix avançar

#### Scenario: Tornar al pas de configuració
- **WHEN** l'organitzador avança al pas 2 i torna al pas 1
- **THEN** es conserva el valor del camp

#### Scenario: Altres jocs
- **WHEN** el joc és Hitster BSO
- **THEN** el camp no apareix i la durada continua sent la pròpia d'aquest joc
