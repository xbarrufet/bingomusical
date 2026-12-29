# Spec Delta

## MODIFIED Requirements

### Requirement: Opció Hitster BSO al wizard
El pas 1 del wizard SHALL mostrar `Hitster BSO` i `Hitster musical` com a jocs disponibles i SHALL permetre seleccionar-los sense canviar el comportament dels altres jocs.

#### Scenario: Selecció del joc
- **WHEN** l’organitzador obre el pas 1 i selecciona Hitster BSO
- **THEN** Hitster BSO queda seleccionat i es mostren les seves opcions específiques

#### Scenario: Selecció de Hitster musical
- **WHEN** l’organitzador obre el pas 1 i selecciona Hitster musical
- **THEN** Hitster musical queda seleccionat i es mostren les seves opcions específiques

#### Scenario: Bingo per defecte
- **WHEN** s’obre un wizard nou
- **THEN** Bingo continua seleccionat per defecte

### Requirement: Configuració de Hitster BSO al wizard
Quan el joc és Hitster BSO, el pas 1 SHALL permetre triar `Basic` i els segons de reproducció, amb `Basic` i 25 segons com a valors inicials; quan és Hitster musical, SHALL permetre `Basic` o `Expert`.

#### Scenario: Valors inicials
- **WHEN** l’organitzador selecciona Hitster BSO
- **THEN** veu dificultat `Basic` i durada de 25 segons

#### Scenario: Valors inicials musical
- **WHEN** l’organitzador selecciona Hitster musical
- **THEN** veu dificultat `Basic` i durada de 25 segons

#### Scenario: Dificultat Expert
- **WHEN** l’organitzador selecciona Hitster musical i tria `Expert`
- **THEN** la configuració Expert es pot enviar i es conserva a la partida

#### Scenario: Durada invàlida
- **WHEN** l’organitzador introdueix una durada buida, no numèrica o no positiva
- **THEN** el wizard mostra un error i impedeix avançar

### Requirement: Pas de font del catàleg Hitster
Quan el joc és Hitster BSO, el pas 2 SHALL informar que s’utilitzarà tot el catàleg Hitster actiu; quan és Hitster musical, SHALL mostrar els blocs musicals actius i exigir-ne un.

#### Scenario: Catàleg disponible
- **WHEN** el catàleg Hitster BSO conté almenys una entrada activa
- **THEN** el pas 2 mostra la disponibilitat i permet crear la sala

#### Scenario: Blocs musicals disponibles
- **WHEN** hi ha blocs musicals actius amb cançons actives
- **THEN** el pas 2 mostra el nom i el recompte de cada bloc i permet seleccionar-ne un

#### Scenario: Catàleg buit
- **WHEN** el catàleg requerit no té cap entrada o bloc actiu
- **THEN** el pas 2 mostra un error explicatiu i no permet crear la sala

#### Scenario: No es mostren playlists
- **WHEN** l’organitzador està al pas 2 de qualsevol variant Hitster
- **THEN** no es mostra la llista de playlists de Spotify ni se n’exigeix cap selecció

### Requirement: Creació de la sala Hitster BSO
En confirmar el pas 2 de Hitster BSO o Hitster musical, el wizard SHALL crear una sala amb la configuració i la font seleccionades i mostrar el pas 3 amb el codi i els jugadors connectats.

#### Scenario: Sala creada
- **WHEN** l’organitzador confirma Hitster BSO amb un catàleg no buit
- **THEN** es crea una sala en estat `lobby` amb `gameType: hitster-bso` i es mostra el pas 3

#### Scenario: Sala musical creada
- **WHEN** l’organitzador confirma Hitster musical amb el bloc «Temazos»
- **THEN** es crea una sala en estat `lobby` amb `gameType: hitster-music`, el bloc seleccionat i es mostra el pas 3

#### Scenario: Recarregar la sala
- **WHEN** l’organitzador recarrega una sala Hitster en estat `lobby`
- **THEN** el wizard es reobre en el pas 3 amb la configuració, la font i els jugadors conservats
