# discovery-game Specification

## Purpose

Partida per descobrir cançons quan els participants fan servir cartrons físics o cap cartró: sense sala, sense jugadors i sense cartrons generats.

## Requirements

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
- **WHEN** la playlist no existeix o no té cap cançó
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

### Requirement: Control de les cançons
L'organitzador SHALL poder extreure la cançó següent (aleatòria i sense repetir), pausar, reprendre, revelar i finalitzar la partida amb el mateix comportament que al bingo.

#### Scenario: Playlist exhaurida
- **WHEN** ja han sonat totes les cançons de la playlist
- **THEN** la següent extracció respon 400 “Ja s'han extret totes les cançons configurades”

#### Scenario: Finalitzar
- **WHEN** l'organitzador finalitza la partida
- **THEN** la música s'atura i l'estat passa a `finished`

### Requirement: Pantalla de TV de descobriment
La pantalla de TV d'una partida `discovery` SHALL mostrar la cançó actual i, si la llista de cançons no és visible, l'historial de les ja revelades, i la lletra segons la configuració, amb el QR de la llista (si `show` és cert) i sense llista de jugadors. Amb la llista visible, sota el QR només es mostra el recompte de cançons descobertes.

#### Scenario: Cançó sense revelar
- **WHEN** sona una cançó no revelada
- **THEN** la TV no mostra títol ni artista

#### Scenario: Cançó revelada
- **WHEN** l'organitzador la revela
- **THEN** la TV mostra títol, artista, any i portada, i l'afegeix a l'historial

#### Scenario: Llista visible
- **WHEN** `playlistDisplay.show` és cert
- **THEN** sota el QR només hi ha el recompte «Cançons descobertes · N de M» i no hi ha l'historial de cançons descobertes

### Requirement: Creació des del wizard
El wizard de creació SHALL permetre triar Descobriment i, en triar-lo, ometre el pas de configuració del cartró.

#### Scenario: Flux curt
- **WHEN** l'organitzador tria Descobriment i una playlist
- **THEN** en crear la partida va directament al control, sense pas d'espera de jugadors

### Requirement: Llista a la zona de la lletra de la TV
Si `playlistDisplay.show` és cert, la pantalla de TV d'una partida `discovery` SHALL mostrar la llista de cançons (`número - títol - intèrpret`, ordenada per número) a la zona de la lletra, aplicant `onlyDiscovered` igual que la llista del QR. Quan hi ha lletra per mostrar, la llista SHALL desaparèixer i en el seu lloc es mostra la lletra; quan la lletra deixa de mostrar-se, la llista SHALL tornar.

#### Scenario: Sense lletra
- **WHEN** `show` és cert i no hi ha lletra per mostrar (lletra desactivada, abans de revelar amb mode `after-reveal`, o cançó sense lletra)
- **THEN** la zona de la lletra mostra la llista de cançons

#### Scenario: Apareix la lletra
- **WHEN** hi ha lletra per mostrar
- **THEN** la llista no es veu i es mostra la lletra

#### Scenario: La lletra deixa de mostrar-se
- **WHEN** s'extreu la cançó següent i encara no n'hi ha lletra per mostrar
- **THEN** la zona torna a mostrar la llista

#### Scenario: Només descobertes
- **WHEN** `onlyDiscovered` és cert
- **THEN** la llista de la zona només conté les cançons revelades, i mostra «Encara no s'ha descobert cap cançó» si cap ho està

#### Scenario: Playlist oculta
- **WHEN** `show` és fals
- **THEN** la zona de la lletra no mostra cap llista

### Requirement: La llista de la TV mostra totes les cançons
La llista de cançons de la zona de la lletra de la TV SHALL mostrar totes les cançons que li corresponen sense tallar-ne cap, adaptant la mida del text i el nombre de columnes a l'espai disponible.

#### Scenario: Llista llarga
- **WHEN** la playlist té moltes cançons (per exemple, 90)
- **THEN** la zona mostra les 90 cançons, sense que cap quedi tallada ni fora de la zona

#### Scenario: Canvi de mida de la pantalla
- **WHEN** la finestra de la pantalla de TV canvia de mida
- **THEN** la llista torna a ajustar-se perquè es vegin totes les cançons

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
