# Spec Delta

## ADDED Requirements

### Requirement: Creació de partida Hitster BSO
`POST /api/games` SHALL crear una partida Hitster BSO en estat `lobby` sense requerir `playlistId`, sempre que existeixi almenys una entrada activa al catàleg Hitster.

#### Scenario: Creació correcta
- **WHEN** l’organitzador envia `gameType: hitster-bso` i una configuració Basic vàlida
- **THEN** respon 201 amb la sala, la configuració, l’organitzador i l’estat `lobby`

#### Scenario: Sense catàleg actiu
- **WHEN** l’organitzador intenta crear Hitster BSO sense entrades actives al catàleg
- **THEN** respon 400 i no crea cap partida

#### Scenario: Playlist ignorada
- **WHEN** la petició Hitster BSO inclou un `playlistId`
- **THEN** la partida continua utilitzant el catàleg Hitster i no depèn de la playlist

### Requirement: Inici de partida Hitster BSO
En iniciar una partida Hitster BSO, el sistema SHALL generar els taulells dels jugadors connectats i SHALL passar la sala a estat `playing` sense iniciar automàticament cap ronda.

#### Scenario: Inici amb jugadors
- **WHEN** l’organitzador prem «Inici Partida» amb almenys un jugador connectat
- **THEN** la partida passa a `playing`, els jugadors reben taulell i queda disponible l’acció «Nova pregunta»

#### Scenario: Sense jugadors
- **WHEN** l’organitzador intenta iniciar Hitster BSO sense cap jugador connectat
- **THEN** respon 400 i la partida es manté en `lobby`

#### Scenario: Primera ronda manual
- **WHEN** la partida passa a `playing`
- **THEN** no es selecciona ni reprodueix cap cançó fins que l’administrador inicia una nova pregunta

### Requirement: Estat públic segons audiència
Les vistes d’administració, jugador i TV SHALL exposar només la informació de Hitster BSO adequada a cada audiència i SHALL ocultar la solució fins que la ronda es tanqui.

#### Scenario: Vista de jugador
- **WHEN** el jugador consulta una ronda activa
- **THEN** veu el color, la pregunta, el compte enrere i el seu estat de resposta, però no la solució

#### Scenario: Vista d’administració
- **WHEN** l’administrador consulta una ronda activa
- **THEN** veu la cançó seleccionada, les respostes rebudes i les accions disponibles per revelar o validar

#### Scenario: Vista de TV
- **WHEN** la TV consulta una ronda activa
- **THEN** mostra el color, la pregunta, el compte enrere i els jugadors que ja han contestat, sense revelar la solució abans d’hora

### Requirement: Finalització per línia
Una partida Hitster BSO SHALL passar a `finished` quan un o més jugadors completin una línia i SHALL conservar tots els guanyadors.

#### Scenario: Un guanyador
- **WHEN** un jugador completa una línia horitzontal, vertical o diagonal
- **THEN** la partida passa a `finished` i el jugador apareix com a guanyador

#### Scenario: Guanyadors múltiples
- **WHEN** dos o més jugadors completen una línia en la mateixa ronda
- **THEN** la partida passa a `finished` i tots apareixen com a guanyadors

#### Scenario: Partida finalitzada
- **WHEN** la partida Hitster BSO està `finished`
- **THEN** no es poden iniciar rondes, enviar respostes ni marcar caselles
