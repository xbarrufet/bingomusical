## MODIFIED Requirements

### Requirement: Endpoint públic de cançons
`GET /api/games/:id/songs` SHALL retornar, sense autenticació, l'estat de la partida i la llista `{ number, title, artist }` ordenada per número, per a qualsevol partida (`discovery` o bingo) amb `playlistDisplay.show` cert, aplicant `onlyDiscovered`.

#### Scenario: Camps exposats
- **WHEN** es consulta l'endpoint d'una partida amb `show` cert
- **THEN** cada cançó només porta `number`, `title` i `artist`, sense any, portada, URI de Spotify ni ordre d'extracció

#### Scenario: Playlist oculta
- **WHEN** `show` és fals
- **THEN** respon 404

#### Scenario: Altres tipus de joc
- **WHEN** la partida és de bingo amb `show` fals
- **THEN** respon 404

#### Scenario: Partida de bingo amb la llista activada
- **WHEN** la partida és de bingo amb `show` cert
- **THEN** retorna la llista com en una partida de Descobriment

### Requirement: Opcions al pas de playlist del wizard
El pas de playlist del wizard SHALL mostrar la casella «Mostrar playlist» i la casella «Mostrar només cançons ja descobertes», aquesta última deshabilitada mentre la primera no estigui marcada, tant per a Descobriment com per a bingo. Per a bingo, `show` és fals per defecte.

#### Scenario: Casella principal desmarcada
- **WHEN** «Mostrar playlist» no està marcada
- **THEN** «Mostrar només cançons ja descobertes» està deshabilitada i desmarcada

#### Scenario: Casella principal marcada
- **WHEN** l'organitzador marca «Mostrar playlist»
- **THEN** la segona casella s'habilita i es pot marcar

#### Scenario: Desmarcar la principal
- **WHEN** l'organitzador desmarca «Mostrar playlist» amb la segona marcada
- **THEN** la segona es desmarca i es deshabilita

#### Scenario: Wizard de bingo
- **WHEN** es crea una partida de bingo
- **THEN** el pas de playlist mostra les dues caselles, amb «Mostrar playlist» desmarcada per defecte

## ADDED Requirements

### Requirement: Botó entre cartró i llista
Si la partida de bingo té `playlistDisplay.show` cert, la pantalla de cartró del player SHALL mostrar un botó petit a dalt a la dreta que obre la llista de cançons d'aquella partida (amb la regla `onlyDiscovered`), i la llista SHALL tenir un botó equivalent a dalt a la dreta per tornar al cartró, sense perdre les marques. Si `show` és fals no hi ha botó. El jugador no ha d'escanejar cap QR, i no hi ha cap gest de swipe.

#### Scenario: Anar a la llista
- **WHEN** el jugador és al cartró d'una partida amb `show` cert i prem el botó de dalt a la dreta
- **THEN** veu la llista de cançons ordenada per número

#### Scenario: Tornar al cartró
- **WHEN** és a la llista i prem el botó de dalt a la dreta
- **THEN** torna al cartró amb les marques intactes

#### Scenario: Llista desactivada
- **WHEN** la partida té `show` fals
- **THEN** el cartró no mostra cap botó de llista

### Requirement: Llista de Descobriment oberta des del player
Quan des de `/player` s'escaneja el QR de llista d'una partida `discovery`, l'app SHALL obrir la pantalla de llista d'aquella partida, sense mostrar l'error «Aquesta partida no admet jugadors». Aquesta llista es mostra sola, sense cartró ni botó per anar-hi.

#### Scenario: Escaneig del QR de Descobriment
- **WHEN** s'escaneja el QR de llista d'una partida `discovery` amb `show` cert
- **THEN** s'obre la llista sense botó de cartró

#### Scenario: Llista no disponible
- **WHEN** el QR és d'una partida `discovery` amb `show` fals o finalitzada
- **THEN** la pantalla indica que la llista no està disponible o que la partida ha acabat
