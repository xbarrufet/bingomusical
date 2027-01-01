# game-lifecycle Specification

## Purpose

Creació i control d’una partida pel seu organitzador: estats, extracció de cançons, pausa, revelació i visibilitat segons l’audiència.

## Requirements

### Requirement: Creació de partida
`POST /api/games` SHALL crear una partida en estat `lobby` amb un codi de sala de 6 caràcters hexadecimals en majúscules, per a un organitzador autenticat. La petició pot indicar el tipus de joc (`gameType`, per defecte `bingo`) i la seva configuració (`config`); tots dos es desen amb la partida i es retornen a la resposta. La mida de la playlist es valida segons el rang del joc triat.

#### Scenario: Creació correcta
- **WHEN** l'organitzador envia una playlist vàlida i camps de cartró
- **THEN** respon 201 amb la partida, `status: lobby`, el codi de sala, l'organitzador com a amfitrió, `gameType` i `config`

#### Scenario: Playlist no vàlida o fora de rang
- **WHEN** la playlist no existeix o, en un joc amb rang (Bingo), té menys cançons que el mínim
- **THEN** respon 400 amb un missatge explicatiu que indica el rang

#### Scenario: Playlist més llarga que el màxim del Bingo
- **WHEN** la playlist té més cançons que el màxim del Bingo
- **THEN** la partida es crea i en iniciar-la usa el màxim de cançons triades a l'atzar

#### Scenario: Camps de cartró
- **WHEN** es sol·liciten camps entre `number`, `title` i `artist`
- **THEN** només es conserven els camps vàlids; si en queda cap de vàlid, per defecte són tots tres; si es demana una llista sense cap camp vàlid, respon 400

#### Scenario: Jugadors preconfigurats
- **WHEN** la petició inclou noms de jugadors
- **THEN** es retallen, s'eliminen els buits i se'n conserven com a màxim 40

#### Scenario: Playlist de Spotify
- **WHEN** el `playlistId` comença per `spotify-`
- **THEN** la partida es crea sense cançons i aquestes es carreguen en iniciar-la

#### Scenario: Joc per defecte
- **WHEN** la petició no inclou `gameType` ni `config`
- **THEN** la partida es crea com a `bingo` amb la configuració per defecte

#### Scenario: Joc desconegut o no disponible
- **WHEN** `gameType` no és un joc disponible (per exemple `hitster`)
- **THEN** respon 400 amb un missatge explicatiu i no es crea cap partida

#### Scenario: Configuració del Bingo no vàlida
- **WHEN** la configuració trenca els límits o és incompatible amb el nombre de cançons de la playlist
- **THEN** respon 400 indicant quin valor és incorrecte i no es crea cap partida

#### Scenario: Partides anteriors
- **WHEN** es carrega una partida creada abans d'aquest canvi, sense tipus ni configuració desats
- **THEN** es tracta com a `bingo` amb la configuració per defecte

### Requirement: Permisos de l’amfitrió
Només l’organitzador que ha creat la partida SHALL poder consultar la vista d’administració i controlar-la. Com a única excepció, una TV vinculada a la partida SHALL poder executar `pause`, `resume`, `reveal`, `draw` i l'ajust de la sincronització de la lletra (`lyrics/offset`) amb el seu token de control; qualsevol altra acció continua reservada a l’organitzador.

#### Scenario: Altre organitzador
- **WHEN** un organitzador diferent de l’amfitrió intenta controlar la partida
- **THEN** respon 403

#### Scenario: Partida inexistent
- **WHEN** el codi no existeix (la cerca no distingeix majúscules)
- **THEN** respon 404 “Partida no trobada”

#### Scenario: TV vinculada executa una acció permesa
- **WHEN** una TV vinculada a la partida executa `pause`, `resume`, `reveal`, `draw` o `lyrics/offset` amb el seu token
- **THEN** l’acció s’aplica com si l’hagués executada l’amfitrió

#### Scenario: TV vinculada intenta una altra acció
- **WHEN** una TV vinculada intenta `close`, `start`, `playlist` o qualsevol altra acció amb el seu token
- **THEN** respon 403

#### Scenario: Token d’una partida tancada
- **WHEN** una TV usa el token d’una partida `finished`
- **THEN** la petició es rebutja i no es modifica la partida

### Requirement: Vistes segons l’audiència
`GET /api/games/:id?view=` SHALL retornar la partida segons l’audiència: `admin` (per defecte, requereix organitzador) amb tota la informació de les cançons extretes; `player` només amb els números de les cançons extretes; `screen` només amb les cançons ja revelades. En totes, la informació d’autenticació dels jugadors NO s’exposa.

#### Scenario: Vista de jugador
- **WHEN** es demana `view=player`
- **THEN** les cançons extretes només inclouen `playlistNumber` i no hi ha tokens ni marques de temps de presència

### Requirement: Inici de partida
`POST /api/games/:id/start` SHALL passar la partida a `playing` generant el cartró dels jugadors connectats que encara no en tenen.

#### Scenario: Cap jugador connectat
- **WHEN** cap jugador és connectat (actiu en els últims 30 s)
- **THEN** respon 400 “Encara no hi ha cap jugador connectat”

#### Scenario: Ja començada
- **WHEN** la partida ja està en `playing`
- **THEN** respon 409

#### Scenario: Playlist de Spotify
- **WHEN** la partida no té cançons carregades
- **THEN** es carreguen de Spotify abans de generar els cartrons

### Requirement: Canvi de playlist
`POST /api/games/:id/playlist` SHALL permetre canviar la playlist mentre la partida no ha començat.

#### Scenario: Partida ja començada
- **WHEN** ja hi ha cançons extretes o cartrons generats
- **THEN** respon 409

### Requirement: Extracció de cançons
`POST /api/games/:id/draw` SHALL escollir a l’atzar una cançó encara no extreta, reproduir-la a Spotify i registrar-la com a no revelada.

#### Scenario: Extracció correcta
- **WHEN** queden cançons
- **THEN** s’afegeix a la llista d’extretes amb el seu ordre, número de playlist, títol, artista, any i portada; la partida deixa d’estar en pausa i la revelació es reinicia

#### Scenario: Totes extretes
- **WHEN** ja s’han extret `maxSongs` cançons
- **THEN** respon 400

### Requirement: Pausa, represa i revelació
L’organitzador SHALL poder pausar i represa la reproducció i revelar l’última cançó extreta.

#### Scenario: Pausa i represa
- **WHEN** crida `pause` o `resume`
- **THEN** s’aplica l’ordre a Spotify i `paused` s’actualitza

#### Scenario: Revelar sense cançons
- **WHEN** no hi ha cap cançó extreta
- **THEN** respon 400

#### Scenario: Revelar
- **WHEN** hi ha almenys una cançó extreta
- **THEN** la ronda actual passa a `revealed` i el camp públic `revealed` passa a cert

### Requirement: Persistència de l’estat
L’estat de la partida SHALL persistir-se a Supabase (partida, participants, cartrons, extraccions i marques) quan Supabase està configurat, de manera que es pugui reconstruir entre invocacions. Només quan no hi ha cap emmagatzematge configurat (com als tests) SHALL romandre en memòria.

#### Scenario: Estats vàlids
- **WHEN** es desa una partida
- **THEN** el seu estat és un de `lobby`, `selecting`, `playing` o `finished`

#### Scenario: Sense Supabase configurat
- **WHEN** no hi ha Supabase configurat (entorn de tests)
- **THEN** l'estat de la partida roman només en memòria i no s'escriu cap fitxer a disc
### Requirement: Llistat de partides de l'amfitrió
`GET /api/games` SHALL retornar les partides iniciades (estat `playing`) de l'organitzador autenticat, amb codi, estat, data de creació, nombre de jugadors i nombre de cançons extretes.

#### Scenario: Llistat propi
- **WHEN** un organitzador autenticat demana el llistat
- **THEN** només rep les seves partides en estat `playing`

#### Scenario: Sales sense iniciar o tancades
- **WHEN** l'organitzador té partides en `lobby` o `finished`
- **THEN** no apareixen al llistat

#### Scenario: Sense autenticació
- **WHEN** la petició no porta organitzador autenticat
- **THEN** respon 401

### Requirement: Tancament de partida
`POST /api/games/:id/close` SHALL passar la partida a `finished`, només per a l'amfitrió.

#### Scenario: Tancament correcte
- **WHEN** l'amfitrió tanca una partida
- **THEN** l'estat passa a `finished` i es persisteix

#### Scenario: Altre organitzador
- **WHEN** un organitzador que no n'és l'amfitrió intenta tancar-la
- **THEN** respon 403

#### Scenario: Partida tancada
- **WHEN** es fa `start`, `draw`, `pause`, `resume`, `reveal` o `playlist` sobre una partida `finished`
- **THEN** respon 409

### Requirement: Inici de partida condicionat als jugadors connectats
La pantalla de preparació SHALL mostrar al botó d'inici el nombre de jugadors connectats, i SHALL mantenir el botó desactivat mentre no hi hagi com a mínim un jugador connectat.

#### Scenario: Cap jugador connectat
- **WHEN** no hi ha cap jugador connectat
- **THEN** el botó d'inici està desactivat i es mostra un missatge indicant que cal almenys un jugador

#### Scenario: Almenys un jugador
- **WHEN** hi ha un o més jugadors connectats
- **THEN** el botó d'inici està actiu i mostra el nombre de jugadors connectats

#### Scenario: Actualització en directe
- **WHEN** un jugador es connecta o es desconnecta mentre la pantalla és oberta
- **THEN** el recompte i l'estat del botó s'actualitzen sense recarregar

#### Scenario: Jugadors no connectats
- **WHEN** hi ha jugadors a la llista però cap és connectat
- **THEN** el recompte és 0 i el botó continua desactivat

#### Scenario: Protecció al servidor
- **WHEN** es fa `start` sense cap jugador connectat
- **THEN** el servidor respon 400 "Encara no hi ha cap jugador connectat"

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

### Requirement: El tipus karaoke ja no existeix
El catàleg de jocs NO SHALL incloure el tipus `karaoke`, i la creació d'una partida d'aquest tipus SHALL ser rebutjada com a tipus desconegut.

#### Scenario: Crear una partida karaoke
- **WHEN** es crea una partida amb `gameType: 'karaoke'`
- **THEN** respon 400 indicant que el tipus de joc no és vàlid i no es crea cap partida

#### Scenario: Catàleg públic
- **WHEN** el client consulta el catàleg de jocs
- **THEN** no hi apareix cap entrada `karaoke`, ni amb la marca d'oculta

### Requirement: Estat de revelat únic per ronda
Cada ronda SHALL tenir un únic estat, igual per a tots els jocs, que és l'única font de veritat de si és revelada: una ronda és revelada quan el seu estat no és `answering`. Aquest estat SHALL exposar-se a la vista pública com a `status` de cada ronda, i la vista pública NO SHALL oferir cap altre indicador de revelat.

#### Scenario: Ronda nova sense revelar
- **WHEN** s'inicia una ronda a qualsevol joc (excepte una ronda que el joc crea ja revelada)
- **THEN** la ronda és `answering` a la vista pública

#### Scenario: Confirmar a Hitster
- **WHEN** l'organitzador confirma una ronda revelada de Hitster amb totes les respostes validades
- **THEN** l'estat de la ronda passa a `confirmed` i continua comptant com a revelada

#### Scenario: Revelar a Hitster
- **WHEN** la ronda de Hitster es revela, manualment o en acabar el temps de resposta
- **THEN** la ronda deixa d'estar en `answering` i el seu `status` a la vista pública és `revealed` (o `confirmed` un cop confirmada)

#### Scenario: Partida desada amb el format antic
- **WHEN** es carrega una partida desada abans d'aquest canvi, amb rondes sense estat de revelat
- **THEN** cada ronda es carrega com a `revealed` si ho estava (pel camp `revealed` de la ronda, per l'estat de la ronda de Hitster o, a l'última ronda, pel `revealed` de la partida) i com a `answering` si no, i la partida continua funcionant

### Requirement: Vista pública uniforme de rondes
La vista pública de la partida SHALL exposar `rounds` (historial) i `round` (la ronda actual, o `null` si no n'hi ha), amb la mateixa forma per a tots els jocs: `id`, `number`, `playlistNumber`, `status`, `startedAt`, `deadlineAt`, `timerPausedAt` i `song`. Les dades pròpies de Hitster SHALL anar a `round.hitster`. La vista NO SHALL emetre `drawn`, `timer`, `revealed` ni `hitster.round`.

#### Scenario: Bingo i Hitster amb la mateixa forma
- **WHEN** un client consulta la vista pública d'una partida de Bingo, Descobriment o Hitster amb una ronda en joc
- **THEN** `round` té els mateixos camps comuns en tots els jocs, i només Hitster afegeix `round.hitster`

#### Scenario: Sense ronda
- **WHEN** la partida encara no ha iniciat cap ronda
- **THEN** `round` és `null` i `rounds` és buit

#### Scenario: Temps de la ronda
- **WHEN** la partida té temps per cançó
- **THEN** `round.deadlineAt` i `round.timerPausedAt` indiquen el límit i la pausa, per a tots els jocs

#### Scenario: Camps antics eliminats
- **WHEN** un client consulta la vista pública de qualsevol partida
- **THEN** la resposta no conté `drawn`, `timer`, `revealed` ni `hitster.round`

### Requirement: Cançó de la ronda a la vista pública
Cada ronda pública SHALL portar `song` amb la pista de Spotify (títol, artista, any, portada, URI i durada), també a Hitster BSO. La informació de la pel·lícula o sèrie SHALL anar a `round.hitster.solution`. `song` SHALL ser `null` mentre la ronda és `answering`, excepte per a l'administrador.

#### Scenario: Ronda sense revelar vista per la TV
- **WHEN** la TV consulta una ronda `answering`
- **THEN** `song` és `null`

#### Scenario: Ronda revelada
- **WHEN** la ronda és `revealed` o `confirmed`
- **THEN** `song` porta títol, artista, any i portada de la pista

#### Scenario: Administrador
- **WHEN** l'administrador consulta una ronda `answering`
- **THEN** `song` porta les dades de la pista

#### Scenario: Hitster BSO
- **WHEN** una ronda de Hitster BSO és revelada
- **THEN** `song` és la pista de Spotify i la pel·lícula o sèrie es llegeix a `round.hitster.solution`

### Requirement: Emmascarat de rondes per audiència
La vista pública SHALL aplicar una sola regla d'emmascarat a totes les rondes. El jugador SHALL rebre de cada ronda només `number`, `playlistNumber` i `status`, i NO SHALL rebre `song`. A Hitster, la ronda actual SHALL portar a més el seu temps (`startedAt`, `deadlineAt`, `timerPausedAt`) i `round.hitster` amb les dades que ja tenia permeses, entre elles la seva pròpia resposta.

#### Scenario: Jugador de Bingo
- **WHEN** un jugador consulta la partida amb rondes en joc
- **THEN** cada ronda porta només `number`, `playlistNumber` i `status`

#### Scenario: Jugador de Hitster
- **WHEN** un jugador de Hitster consulta la ronda en joc
- **THEN** no rep `song` ni la solució abans de revelar-la, i sí el temps de la ronda i la seva pròpia resposta

#### Scenario: Historial a la TV
- **WHEN** la TV consulta `rounds` amb rondes anteriors revelades i una en joc
- **THEN** les revelades porten `song` i la que és en joc, `null`
