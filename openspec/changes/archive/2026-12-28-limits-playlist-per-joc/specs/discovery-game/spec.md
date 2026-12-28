## ADDED Requirements

### Requirement: Playlists de qualsevol mida
Descobriment NO SHALL tenir rang de cançons: una playlist amb qualsevol nombre de cançons, des d'una, SHALL ser vàlida per crear-hi una partida, i el llistat de playlists del wizard NO SHALL amagar-ne cap per mida.

#### Scenario: Playlist curta
- **WHEN** l'organitzador tria una playlist de 8 cançons
- **THEN** pot crear la partida de Descobriment

#### Scenario: Playlist molt llarga
- **WHEN** l'organitzador tria una playlist de 300 cançons
- **THEN** pot crear la partida i totes les cançons es poden descobrir

#### Scenario: Llista de Spotify del wizard
- **WHEN** l'organitzador arriba al pas de playlist de Descobriment
- **THEN** hi veu totes les seves playlists amb almenys una cançó, independentment de la mida

## MODIFIED Requirements

### Requirement: Creació sense sala
`POST /api/games` amb `gameType: discovery` SHALL crear la partida directament en estat `playing`, sense jugadors, sense cartrons i sense esperar cap connexió.

#### Scenario: Creació correcta
- **WHEN** l'organitzador envia una playlist vàlida
- **THEN** respon 201 amb `status: playing`, sense jugadors, i no es valida ni es genera cap cartró

#### Scenario: Camps i jugadors ignorats
- **WHEN** la petició inclou `players`, `cardFields`, files o columnes
- **THEN** s'ignoren

#### Scenario: Playlist no vàlida
- **WHEN** la playlist no existeix o no té cap cançó
- **THEN** respon 400 amb un missatge explicatiu
