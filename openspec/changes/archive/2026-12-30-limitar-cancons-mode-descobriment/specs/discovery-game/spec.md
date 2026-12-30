# Spec Delta

## MODIFIED Requirements

### Requirement: Playlists de qualsevol mida
Descobriment NO SHALL tenir rang de cançons: una playlist amb qualsevol nombre de cançons, des d'una, SHALL ser vàlida per crear-hi una partida, i el llistat de playlists del wizard NO SHALL amagar-ne cap per mida. Si el límit de cançons està desactivat, es poden descobrir totes les cançons de la playlist.

#### Scenario: Playlist curta
- **WHEN** l'organitzador tria una playlist de 8 cançons
- **THEN** pot crear la partida de Descobriment

#### Scenario: Playlist molt llarga
- **WHEN** l'organitzador tria una playlist de 300 cançons i desactiva el límit
- **THEN** pot crear la partida i totes les cançons es poden descobrir

#### Scenario: Llista de Spotify del wizard
- **WHEN** l'organitzador arriba al pas de playlist de Descobriment
- **THEN** hi veu totes les seves playlists amb almenys una cançó, independentment de la mida

## ADDED Requirements

### Requirement: Límit configurable de cançons
La configuració de Descobriment SHALL permetre activar un límit de cançons amb un nombre enter positiu. El límit inicial SHALL estar activat amb el màxim de boles configurat per al Bingo; si està desactivat, la partida no té límit de cançons.

#### Scenario: Configuració per defecte
- **WHEN** es crea una partida de Descobriment sense indicar un límit
- **THEN** el límit queda activat amb el màxim de boles configurat al servidor

#### Scenario: Límit desactivat
- **WHEN** es crea una partida de Descobriment amb el límit desactivat
- **THEN** la partida pot extreure totes les cançons disponibles de la playlist

#### Scenario: Valor de límit invàlid
- **WHEN** el límit està activat i el valor és buit, no enter o menor que 1
- **THEN** la creació respon 400 indicant que el límit ha de ser un enter positiu

### Requirement: Extracció aleatòria fins al límit
Una partida de Descobriment SHALL extreure cançons aleatòriament i sense repetir-les, fins al límit configurat quan estigui activat o fins que s’esgoti la playlist quan no hi hagi límit.

#### Scenario: Playlist més llarga que el límit
- **WHEN** el límit està activat i la playlist conté més cançons que el límit
- **THEN** la partida usa una selecció aleatòria de cançons que no supera el límit

#### Scenario: Playlist més curta que el límit
- **WHEN** el límit està activat i la playlist conté menys cançons que el límit
- **THEN** es poden extreure totes les cançons disponibles sense repetir-les

#### Scenario: Límit assolit
- **WHEN** ja s’han extret tantes cançons com el límit configurat
- **THEN** una extracció addicional es rebutja com quan la playlist s’ha exhaurit

#### Scenario: Sense límit
- **WHEN** el límit està desactivat
- **THEN** es poden extreure cançons fins que no en quedi cap a la playlist

### Requirement: Compatibilitat amb partides de Descobriment existents
Una partida de Descobriment desada sense la configuració de límit SHALL conservar el comportament sense límit.

#### Scenario: Partida existent
- **WHEN** es carrega una partida de Descobriment creada abans de la configuració del límit
- **THEN** la partida permet extreure cançons fins a esgotar la playlist
