# Spec Delta

## ADDED Requirements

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
