# discovery-game Specification

## Purpose

Partida per descobrir cançons quan els participants fan servir cartrons físics o cap cartró: sense sala, sense jugadors i sense cartrons generats.

## ADDED Requirements

### Requirement: Joc disponible al catàleg
El catàleg de jocs SHALL incloure el joc `discovery` (Descobriment) com a disponible, sense paràmetres de cartró.

#### Scenario: Catàleg
- **WHEN** l'organitzador consulta `GET /api/games/catalog`
- **THEN** el joc `discovery` hi apareix amb `available: true` i només admet l'opció de lletra a la configuració

### Requirement: Creació sense sala
`POST /api/games` amb `gameType: discovery` SHALL crear la partida directament en estat `playing`, sense jugadors, sense cartrons i sense esperar cap connexió.

#### Scenario: Creació correcta
- **WHEN** l'organitzador envia una playlist vàlida
- **THEN** respon 201 amb `status: playing`, sense jugadors, i no es valida ni es genera cap cartró

#### Scenario: Camps i jugadors ignorats
- **WHEN** la petició inclou `players`, `cardFields`, files o columnes
- **THEN** s'ignoren

#### Scenario: Playlist no vàlida
- **WHEN** la playlist no existeix o no té el mínim de cançons del sistema
- **THEN** respon 400 amb un missatge explicatiu

### Requirement: Cap accés de jugadors
Una partida `discovery` SHALL NOT admetre jugadors: no hi ha codi per escriure ni formulari d'entrada, ni cartrons.

#### Scenario: Intent d'unió
- **WHEN** es fa `join`, `heartbeat` o `mark` sobre una partida `discovery`
- **THEN** respon 400 “Aquesta partida no admet jugadors”

### Requirement: Opcions de visualització de la playlist
La partida SHALL tenir l'opció general `playlistDisplay` amb `show` (mostrar la playlist) i `onlyDiscovered` (mostrar només les cançons ja descobertes). `onlyDiscovered` només té efecte si `show` és cert; en cas contrari es desa com a fals. Per a `discovery`, `show` és cert i `onlyDiscovered` fals per defecte.

#### Scenario: Valors per defecte
- **WHEN** es crea una partida `discovery` sense `playlistDisplay`
- **THEN** té `show: true` i `onlyDiscovered: false`

#### Scenario: Mostrar desactivat
- **WHEN** es crea la partida amb `show: false` i `onlyDiscovered: true`
- **THEN** es desa `show: false` i `onlyDiscovered: false`

#### Scenario: Valors no booleans
- **WHEN** els valors no són booleans
- **THEN** respon 400 amb el camp afectat

### Requirement: Opcions al pas de playlist del wizard
El pas de playlist del wizard SHALL mostrar la casella «Mostrar playlist» i la casella «Mostrar només cançons ja descobertes», aquesta última deshabilitada mentre la primera no estigui marcada.

#### Scenario: Casella principal desmarcada
- **WHEN** «Mostrar playlist» no està marcada
- **THEN** «Mostrar només cançons ja descobertes» està deshabilitada i desmarcada

#### Scenario: Casella principal marcada
- **WHEN** l'organitzador marca «Mostrar playlist»
- **THEN** la segona casella s'habilita i es pot marcar

#### Scenario: Desmarcar la principal
- **WHEN** l'organitzador desmarca «Mostrar playlist» amb la segona marcada
- **THEN** la segona es desmarca i es deshabilita

### Requirement: Llista de cançons per QR
Si `playlistDisplay.show` és cert, la pantalla de TV d'una partida `discovery` SHALL mostrar un QR que porta a `/player?room=<codi>`. Aquesta pàgina SHALL ser de només lectura i mostrar `número - títol - intèrpret`, ordenat pel número de la playlist de menor a major. Si `onlyDiscovered` és fals mostra tota la playlist, hagin sonat o no, com a pistes; si és cert, només les cançons revelades. No indica quina és la cançó actual ni l'ordre d'extracció.

#### Scenario: Llista completa
- **WHEN** `onlyDiscovered` és fals i s'obre la URL del QR
- **THEN** es mostra una fila per cada cançó de la playlist, ordenades per número ascendent

#### Scenario: Només descobertes
- **WHEN** `onlyDiscovered` és cert
- **THEN** només hi surten les cançons revelades, ordenades per número, i una cançó que sona sense revelar no hi apareix

#### Scenario: Llista buida
- **WHEN** `onlyDiscovered` és cert i encara no s'ha revelat cap cançó
- **THEN** es mostra «Encara no s'ha descobert cap cançó»

#### Scenario: Playlist oculta
- **WHEN** `show` és fals
- **THEN** la TV no mostra el QR i la pàgina `/player?room=<codi>` indica que la llista no està disponible

#### Scenario: Partida finalitzada
- **WHEN** la partida és `finished`
- **THEN** la pàgina indica que la partida ha acabat

#### Scenario: Partida inexistent
- **WHEN** el codi no existeix
- **THEN** la pàgina mostra «Partida no trobada»

### Requirement: Endpoint públic de cançons
`GET /api/games/:id/songs` SHALL retornar, sense autenticació, l'estat de la partida i la llista `{ number, title, artist }` ordenada per número, només per a partides `discovery` amb `playlistDisplay.show` cert, aplicant `onlyDiscovered`.

#### Scenario: Camps exposats
- **WHEN** es consulta l'endpoint d'una partida `discovery`
- **THEN** cada cançó només porta `number`, `title` i `artist`, sense any, portada, URI de Spotify ni ordre d'extracció

#### Scenario: Playlist oculta
- **WHEN** `show` és fals
- **THEN** respon 404

#### Scenario: Altres tipus de joc
- **WHEN** la partida és de bingo
- **THEN** respon 404

### Requirement: Control de les cançons
L'organitzador SHALL poder extreure la cançó següent (aleatòria i sense repetir), pausar, reprendre, revelar i finalitzar la partida amb el mateix comportament que al bingo.

#### Scenario: Playlist exhaurida
- **WHEN** ja han sonat totes les cançons de la playlist
- **THEN** la següent extracció respon 400 “Ja s'han extret totes les cançons configurades”

#### Scenario: Finalitzar
- **WHEN** l'organitzador finalitza la partida
- **THEN** la música s'atura i l'estat passa a `finished`

### Requirement: Pantalla de TV de descobriment
La pantalla de TV d'una partida `discovery` SHALL mostrar la cançó actual i l'historial de les ja revelades, i la lletra segons la configuració, amb el QR de la llista (si `show` és cert) i sense llista de jugadors.

#### Scenario: Cançó sense revelar
- **WHEN** sona una cançó no revelada
- **THEN** la TV no mostra títol ni artista

#### Scenario: Cançó revelada
- **WHEN** l'organitzador la revela
- **THEN** la TV mostra títol, artista, any i portada, i l'afegeix a l'historial

### Requirement: Creació des del wizard
El wizard de creació SHALL permetre triar Descobriment i, en triar-lo, ometre el pas de configuració del cartró.

#### Scenario: Flux curt
- **WHEN** l'organitzador tria Descobriment i una playlist
- **THEN** en crear la partida va directament al control, sense pas d'espera de jugadors
