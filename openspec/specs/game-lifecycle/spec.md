# game-lifecycle Specification

## Purpose

Creació i control d’una partida pel seu organitzador: estats, extracció de cançons, pausa, revelació i visibilitat segons l’audiència.

## Requirements

### Requirement: Creació de partida
`POST /api/games` SHALL crear una partida en estat `lobby` amb un codi de sala de 6 caràcters hexadecimals en majúscules, per a un organitzador autenticat.

#### Scenario: Creació correcta
- **WHEN** l’organitzador envia una playlist vàlida i camps de cartró
- **THEN** respon 201 amb la partida, `status: lobby`, el codi de sala i l’organitzador com a amfitrió

#### Scenario: Playlist no vàlida o fora de rang
- **WHEN** la playlist no existeix o no té entre el mínim i el màxim de cançons
- **THEN** respon 400 amb un missatge explicatiu

#### Scenario: Camps de cartró
- **WHEN** es sol·liciten camps entre `number`, `title` i `artist`
- **THEN** només es conserven els camps vàlids; si en queda cap de vàlid, per defecte són tots tres; si es demana una llista sense cap camp vàlid, respon 400

#### Scenario: Jugadors preconfigurats
- **WHEN** la petició inclou noms de jugadors
- **THEN** es retallen, s’eliminen els buits i se’n conserven com a màxim 40

#### Scenario: Playlist de Spotify
- **WHEN** el `playlistId` comença per `spotify-`
- **THEN** la partida es crea sense cançons i aquestes es carreguen en iniciar-la

### Requirement: Permisos de l’amfitrió
Només l’organitzador que ha creat la partida SHALL poder consultar la vista d’administració i controlar-la.

#### Scenario: Altre organitzador
- **WHEN** un organitzador diferent de l’amfitrió intenta controlar la partida
- **THEN** respon 403

#### Scenario: Partida inexistent
- **WHEN** el codi no existeix (la cerca no distingeix majúscules)
- **THEN** respon 404 “Partida no trobada”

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
