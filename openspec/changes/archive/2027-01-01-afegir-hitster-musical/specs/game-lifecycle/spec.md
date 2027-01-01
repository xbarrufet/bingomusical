# Spec Delta

## MODIFIED Requirements

### Requirement: Creació de partida Hitster BSO
`POST /api/games` SHALL crear una partida Hitster BSO o Hitster musical en estat `lobby` sense requerir `playlistId`, sempre que el catàleg corresponent estigui disponible i, per a Hitster musical, s’hagi indicat un bloc actiu.

#### Scenario: Creació correcta
- **WHEN** l’organitzador envia `gameType: hitster-bso` i una configuració vàlida
- **THEN** respon 201 amb la sala, la configuració, l’organitzador i l’estat `lobby`

#### Scenario: Creació correcta musical
- **WHEN** l’organitzador envia `gameType: hitster-music`, una configuració vàlida i un bloc actiu
- **THEN** respon 201 amb la sala en `lobby` i conserva l’identificador i el nom del bloc

#### Scenario: Sense catàleg actiu
- **WHEN** l’organitzador intenta crear Hitster BSO sense entrades actives
- **THEN** respon 400 i no crea cap partida

#### Scenario: Sense bloc musical
- **WHEN** l’organitzador intenta crear Hitster musical sense bloc o amb un bloc inexistent o desactivat
- **THEN** respon 400 i no crea cap partida

#### Scenario: Playlist ignorada
- **WHEN** una petició Hitster inclou un `playlistId`
- **THEN** la partida continua utilitzant la font Hitster corresponent i no depèn de la playlist

### Requirement: Inici de partida Hitster BSO
En iniciar una partida Hitster BSO o Hitster musical, el sistema SHALL generar els taulells dels jugadors connectats i SHALL passar la sala a estat `playing` sense iniciar automàticament cap ronda.

#### Scenario: Inici amb jugadors
- **WHEN** l’organitzador prem «Inici Partida» amb almenys un jugador connectat en BSO
- **THEN** la partida passa a `playing`, els jugadors reben taulell i queda disponible «Nova pregunta»

#### Scenario: Inici musical amb jugadors
- **WHEN** l’organitzador prem «Inici Partida» amb almenys un jugador connectat en Hitster musical
- **THEN** la partida passa a `playing`, els jugadors reben taulell i la font de rondes queda limitada al bloc seleccionat

#### Scenario: Sense jugadors
- **WHEN** l’organitzador intenta iniciar qualsevol variant Hitster sense cap jugador connectat
- **THEN** respon 400 i la partida es manté en `lobby`

#### Scenario: Primera ronda manual
- **WHEN** una partida Hitster passa a `playing`
- **THEN** no es selecciona ni reprodueix cap cançó fins que l’administrador inicia una nova pregunta
