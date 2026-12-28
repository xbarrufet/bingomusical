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
- **THEN** l’última queda marcada com a revelada i `revealed` passa a cert

### Requirement: Persistència de l’estat
L’estat de la partida SHALL persistir-se a Supabase (partida, participants, cartrons, extraccions i marques) quan està configurat, i en memòria en cas contrari, de manera que es pugui reconstruir entre invocacions.

#### Scenario: Estats vàlids
- **WHEN** es desa una partida
- **THEN** el seu estat és un de `lobby`, `selecting`, `playing` o `finished`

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

### Requirement: El tipus karaoke al catàleg i a la creació
El catàleg de jocs SHALL incloure el tipus `karaoke`, sense configuració ni playlist. La creació d'una partida de tipus `karaoke` SHALL ser vàlida sense playlist, SHALL generar un codi de sala i NO SHALL requerir jugadors connectats per fer sonar cançons.

#### Scenario: Crear Karaoke
- **WHEN** l'organitzador crea una partida de tipus `karaoke` sense playlist
- **THEN** es crea amb codi de sala, estat actiu i cua buida

#### Scenario: Estat de la sessió
- **WHEN** una sessió de Karaoke està oberta
- **THEN** accepta peticions i «Reprodueix» sense cap pas previ d'inici

#### Scenario: Wizard
- **WHEN** l'organitzador obre el wizard de nova partida
- **THEN** Karaoke no hi apareix com a joc a triar

#### Scenario: Sense cartró ni extracció
- **WHEN** es crea una partida de tipus `karaoke`
- **THEN** no es generen cartrons i no es pot fer `draw` ni `reveal`

### Requirement: Vistes segons l'audiència en Karaoke
Les vistes de pantalla i de jugador d'una sessió de Karaoke SHALL incloure la cua i la cançó actual, i SHALL indicar a la vista de jugador quina és la seva pròpia petició sense revelar identificadors dels altres. Cap token ni identificador de jugador SHALL sortir a la cua de les vistes públiques.

#### Scenario: Vista de pantalla
- **WHEN** la pantalla consulta la sessió
- **THEN** rep la cançó actual i la cua amb nom i cançó de cada petició, sense cap token

#### Scenario: Vista de jugador
- **WHEN** un jugador consulta la sessió
- **THEN** rep la cua i, si s'identifica, la seva petició surt marcada per poder cancel·lar-la
