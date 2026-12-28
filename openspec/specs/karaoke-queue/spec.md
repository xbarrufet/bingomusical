# karaoke-queue Specification

## Purpose

Cua de peticions de Karaoke: ordre d'arribada, una petició per jugador, cancel·lació i reproducció controlada manualment per l'organitzador o la TV.

## Requirements

### Requirement: Afegir una petició a la cua
Una petició SHALL contenir la cançó triada i el nom de qui la demana, i SHALL afegir-se al final de la cua. Quan la fa l'organitzador, el nom SHALL ser «Organitzador».

#### Scenario: Petició d'un jugador
- **WHEN** un jugador selecciona una cançó amb lletra
- **THEN** la petició s'afegeix al final de la cua amb el nom del jugador i la cançó, i apareix a les pantalles

#### Scenario: Petició de l'organitzador
- **WHEN** l'organitzador selecciona una cançó amb lletra a la consola
- **THEN** s'afegeix al final de la cua amb el nom «Organitzador»

#### Scenario: Cançó sense lletra
- **WHEN** es vol afegir una cançó sense lletra
- **THEN** la petició es rebutja i la cua no canvia

### Requirement: Una petició per jugador
Un jugador SHALL tenir com a màxim una petició pendent a la cua. La cançó que sona ara no compta com a pendent. L'organitzador NO SHALL tenir aquest límit.

#### Scenario: Segona petició d'un jugador
- **WHEN** un jugador amb una petició pendent en vol afegir una altra
- **THEN** es rebutja amb un missatge que ja en té una a la cua

#### Scenario: Petició mentre la seva sona
- **WHEN** la cançó d'un jugador sona i ell en demana una altra
- **THEN** la nova petició s'accepta

#### Scenario: Peticions concurrents
- **WHEN** el mateix jugador envia dues peticions gairebé alhora
- **THEN** en queda només una a la cua

#### Scenario: Organitzador
- **WHEN** l'organitzador afegeix diverses cançons seguides
- **THEN** totes s'afegeixen a la cua

### Requirement: Màxim de cinc peticions a la cua
La cua SHALL tenir com a màxim cinc peticions pendents alhora, comptant les de l'organitzador. Quan és plena, qualsevol petició nova SHALL rebutjar-se fins que se'n cancel·li una o en comenci a sonar una.

#### Scenario: Cua plena
- **WHEN** la cua té cinc peticions pendents i algú n'afegeix una altra
- **THEN** es rebutja amb un missatge que la cua és plena i la cua no canvia

#### Scenario: Es fa lloc
- **WHEN** la cua és plena i es cancel·la una petició o se'n reprodueix una
- **THEN** es pot afegir una petició nova

#### Scenario: L'organitzador també compta
- **WHEN** la cua té cinc peticions, alguna de l'organitzador, i aquest en vol afegir una altra
- **THEN** es rebutja igual

#### Scenario: Peticions concurrents amb una plaça lliure
- **WHEN** dues peticions arriben alhora i només queda una plaça
- **THEN** se n'accepta una i es rebutja l'altra

#### Scenario: Pantalla del jugador
- **WHEN** la cua és plena
- **THEN** la pantalla del jugador indica que la cua és plena i no deixa afegir cançons

### Requirement: Cancel·lació de peticions
L'organitzador SHALL poder cancel·lar qualsevol petició pendent i un jugador només la seva. La TV vinculada NO SHALL poder cancel·lar peticions.

#### Scenario: L'organitzador cancel·la
- **WHEN** l'organitzador cancel·la una petició de qualsevol jugador
- **THEN** desapareix de la cua i d'ambdues pantalles

#### Scenario: El jugador cancel·la la seva
- **WHEN** un jugador cancel·la la seva petició pendent
- **THEN** desapareix de la cua i pot demanar-ne una altra

#### Scenario: El jugador cancel·la la d'un altre
- **WHEN** un jugador intenta cancel·lar una petició d'un altre jugador
- **THEN** la petició es rebutja amb 403 i la cua no canvia

#### Scenario: TV
- **WHEN** una TV vinculada intenta cancel·lar una petició
- **THEN** respon 403

#### Scenario: Petició que ja ha començat
- **WHEN** es cancel·la una petició que ja ha passat a sonar
- **THEN** respon 409 i la cançó segueix sonant

### Requirement: Reproducció de la cua amb «Reprodueix»
L'acció «Reprodueix» SHALL prendre la primera petició de la cua, fer-la sonar a Spotify, convertir-la en la cançó actual i mostrar-ne la lletra a les pantalles. La cua NO SHALL avançar sola: només «Reprodueix» pot fer sonar una cançó. L'acció SHALL estar disponible a la consola d'administració i a la barra de la TV vinculada.

#### Scenario: Reproduir la primera
- **WHEN** hi ha peticions a la cua i l'organitzador o la TV prem «Reprodueix»
- **THEN** la primera petició surt de la cua, sona a Spotify i es mostra com a cançó actual amb el nom de qui la va demanar

#### Scenario: Cua buida
- **WHEN** es prem «Reprodueix» amb la cua buida
- **THEN** no passa res a la música i es mostra un missatge que no hi ha cap petició

#### Scenario: Una cançó ja sona
- **WHEN** es prem «Reprodueix» mentre sona una cançó i hi ha peticions
- **THEN** la cançó actual se substitueix per la primera de la cua

#### Scenario: Spotify no disponible
- **WHEN** Spotify no pot reproduir la cançó (sense dispositiu, per exemple)
- **THEN** la petició continua a la cua i es mostra l'error, sense perdre-la

#### Scenario: Dues ordres alhora
- **WHEN** l'administració i la TV premen «Reprodueix» gairebé alhora
- **THEN** només es consumeix una petició

### Requirement: Pausa, represa i sincronització de la cançó actual
La cançó actual SHALL poder pausar-se i reprendre's, i SHALL tenir l'ajust de sincronització de la lletra, amb les mateixes regles que una cançó d'una partida.

#### Scenario: Pausar
- **WHEN** l'organitzador o la TV pausa la cançó actual
- **THEN** la música i el rellotge de la lletra s'aturen

#### Scenario: Ajustar la lletra
- **WHEN** l'organitzador o la TV ajusta la sincronització
- **THEN** la lletra de les pantalles es desplaça en conseqüència

#### Scenario: Sincronització a zero a cada cançó
- **WHEN** comença una nova cançó amb «Reprodueix» després d'haver ajustat la sincronització
- **THEN** l'ajust torna a 0,0 s a la consola, a la TV i a la lletra
