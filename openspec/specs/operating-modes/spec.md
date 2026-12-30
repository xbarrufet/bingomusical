# operating-modes Specification

## Purpose

Permet executar l'aplicació en dos modes triats per configuració: un mode simple de servidor propi, sense base de dades ni login, i el mode amb Supabase, amb organitzadors autenticats i dades persistents.

## Requirements

### Requirement: Selecció del mode de funcionament
El sistema SHALL llegir `BINGO_MODE` en arrencar, amb els valors `simple` o `supabase`. Si no està definit, SHALL usar `supabase` quan `SUPABASE_URL` està definida i `simple` en cas contrari. Un valor diferent SHALL fer fallar l'arrencada amb un missatge que indiqui els valors permesos.

#### Scenario: Mode explícit
- **WHEN** `BINGO_MODE=simple` està definit
- **THEN** el sistema funciona en mode simple encara que `SUPABASE_URL` estigui definida

#### Scenario: Mode per defecte amb Supabase configurat
- **WHEN** `BINGO_MODE` no està definit i `SUPABASE_URL` sí
- **THEN** el sistema funciona en mode supabase

#### Scenario: Mode per defecte sense Supabase
- **WHEN** `BINGO_MODE` i `SUPABASE_URL` no estan definits
- **THEN** el sistema funciona en mode simple

#### Scenario: Valor invàlid
- **WHEN** `BINGO_MODE` té un valor diferent de `simple` o `supabase`
- **THEN** l'arrencada falla indicant els valors permesos

### Requirement: Consulta del mode
`GET /api/mode` SHALL retornar el mode actiu (`simple` o `supabase`) sense requerir autenticació.

#### Scenario: Consulta en mode simple
- **WHEN** el sistema funciona en mode simple i es crida `GET /api/mode`
- **THEN** la resposta indica `mode: simple`

### Requirement: Abast dels requisits d'autenticació i de credencials
Els requisits de `organizer-auth` i els de credencials de Spotify per organitzador (desar, esborrar, aïllar i canviar credencials, i el formulari de credencials) SHALL aplicar-se només en mode supabase. En mode simple no s'apliquen.

#### Scenario: Rutes d'autenticació en mode simple
- **WHEN** el sistema funciona en mode simple
- **THEN** no exposa la configuració d'autenticació de Supabase ni accepta tokens Bearer d'organitzador

#### Scenario: Credencials per organitzador en mode simple
- **WHEN** es fa `PUT` o `DELETE` a `/api/spotify/credentials` en mode simple
- **THEN** el sistema respon 404 «Ruta no trobada»

### Requirement: Organitzador únic sense login en mode simple
En mode simple el sistema SHALL tractar totes les peticions als endpoints d'organitzador (creació i control de partides, Spotify, importació de playlists) com a fetes per un únic organitzador, sense requerir sessió, i SHALL NOT respondre 401 amb `organizer_auth_required`.

#### Scenario: Crear partida sense sessió
- **WHEN** es crea una partida en mode simple sense cap capçalera d'autenticació
- **THEN** la partida es crea correctament

#### Scenario: Control de la partida
- **WHEN** una petició d'organitzador, sense autenticació, intenta controlar una partida creada en mode simple
- **THEN** la petició té permís

#### Scenario: Els jugadors continuen sense compte
- **WHEN** un jugador entra a una partida en mode simple
- **THEN** s'identifica només amb el seu nom i el seu token de jugador, com en mode supabase

### Requirement: Spotify configurat per variables d'entorn en mode simple
En mode simple el sistema SHALL llegir el Client ID, el Client Secret i la Redirect URI de Spotify de `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET` i `SPOTIFY_REDIRECT_URI`. `GET /api/spotify/status` SHALL indicar `configured: true` només quan el Client ID i el Client Secret estan definits, SHALL incloure el `client_id` i la Redirect URI, i SHALL NOT retornar mai el Client Secret.

#### Scenario: Spotify configurat
- **WHEN** el Client ID i el Client Secret estan definits a l'entorn
- **THEN** l'estat indica `configured: true` i inclou el `client_id` sense el secret

#### Scenario: Spotify sense configurar
- **WHEN** falta el Client ID o el Client Secret a l'entorn
- **THEN** l'estat indica `configured: false`, i iniciar la connexió respon 503 amb `code: spotify_not_configured`

### Requirement: Connexió de Spotify persistent en mode simple
En mode simple, en completar l'OAuth el sistema SHALL desar el refresh token de Spotify en un fitxer local, de manera que la connexió sobrevisqui a un reinici. El sistema SHALL acceptar alternativament `SPOTIFY_REFRESH_TOKEN` de l'entorn. El refresh token SHALL NOT retornar-se mai al navegador i el fitxer SHALL ser llegible només per l'usuari que executa el servidor.

#### Scenario: Connexió que sobreviu un reinici
- **WHEN** l'organitzador connecta Spotify i el servidor es reinicia
- **THEN** `GET /api/spotify/status` continua indicant `authenticated: true` sense tornar a connectar

#### Scenario: Token d'entorn
- **WHEN** `SPOTIFY_REFRESH_TOKEN` està definit i no hi ha fitxer
- **THEN** la connexió es considera establerta amb aquest token

#### Scenario: Secrets fora del client
- **WHEN** el navegador consulta qualsevol endpoint
- **THEN** cap resposta conté el Client Secret ni el refresh token

### Requirement: State d'OAuth d'un sol ús en mode simple
En mode simple el sistema SHALL validar l'`state` del callback d'OAuth contra els que ha emès, SHALL rebutjar els desconeguts, els caducats (10 minuts) i els ja usats, i SHALL redirigir a la ruta de retorn en cas d'èxit.

#### Scenario: State desconegut
- **WHEN** el callback rep un `state` que el servidor no ha emès
- **THEN** respon 400 sense intercanviar el codi

#### Scenario: State reutilitzat
- **WHEN** el callback rep un `state` que ja s'ha usat
- **THEN** respon 400 sense intercanviar el codi

### Requirement: Pantalla d'inici del mode simple
En mode simple la pantalla d'inici SHALL no mostrar cap login, camp de correu ni de contrasenya, ni formulari de credencials de Spotify. SHALL mostrar el botó de connexió amb Spotify quan Spotify està configurat i sense connectar, i «Nova Partida» quan està connectat. Quan Spotify no està configurat SHALL indicar quines variables d'entorn falten. El client SHALL NOT carregar la llibreria de Supabase.

#### Scenario: Spotify sense connectar
- **WHEN** Spotify està configurat però sense connexió
- **THEN** la pantalla mostra «Connecta Spotify» i cap login

#### Scenario: Spotify connectat
- **WHEN** Spotify està connectat
- **THEN** la pantalla mostra «Nova Partida»

#### Scenario: Spotify sense configurar
- **WHEN** falten `SPOTIFY_CLIENT_ID` o `SPOTIFY_CLIENT_SECRET`
- **THEN** la pantalla indica quines variables falten

### Requirement: Allotjament propi del mode simple
El mode simple SHALL poder executar-se com a un procés Node de llarga durada, sense dependre de Vercel ni de Supabase, i el repo SHALL incloure un `Dockerfile`, un `.env.example` amb totes les variables del mode simple i instruccions per a arrencar-lo. `@supabase/supabase-js` SHALL ser una dependència opcional que el mode simple no necessita instal·lar.

#### Scenario: Arrencada sense Supabase
- **WHEN** s'arrenca el servidor en mode simple sense `@supabase/supabase-js` instal·lat
- **THEN** el servidor arrenca i `GET /api/health` respon 200

#### Scenario: Contenidor
- **WHEN** es construeix la imatge del `Dockerfile` i s'arrenca amb les variables de `.env.example` omplertes
- **THEN** l'aplicació queda disponible al port configurat

### Requirement: El mode supabase no canvia
El mode supabase SHALL mantenir el comportament actual d'autenticació, credencials per organitzador, persistència i desplegament.

#### Scenario: Mode supabase
- **WHEN** el sistema funciona en mode supabase
- **THEN** tots els requisits d'`organizer-auth` i de credencials per organitzador de `spotify-integration` s'apliquen sense canvis

### Requirement: Partides, lletres i sessions de TV persistides a SQLite en mode simple
En mode simple el sistema SHALL desar les partides (jugadors, cartrons, extraccions, reproducció i cua de Karaoke), la cache de lletres i les sessions de TV en un fitxer SQLite, sense cap servidor de base de dades.

#### Scenario: Reinici del servidor
- **WHEN** el servidor es reinicia en mode simple amb una partida en curs
- **THEN** la partida continua existint amb els seus jugadors, cartrons i extraccions i es pot seguir jugant

#### Scenario: Lletres reutilitzades entre reinicis
- **WHEN** es demana la lletra d'una cançó ja consultada abans d'un reinici
- **THEN** el sistema la serveix de la cache sense tornar a consultar LRCLIB

### Requirement: Ubicació del fitxer SQLite
El camí del fitxer SQLite SHALL ser el de `BINGO_SQLITE_PATH` i, si no està definit, `data/bingo.sqlite`; amb `NODE_ENV=test` SHALL ser una base en memòria.

#### Scenario: Camí del fitxer
- **WHEN** `BINGO_SQLITE_PATH` està definit
- **THEN** el sistema crea i fa servir aquest fitxer

#### Scenario: Tests
- **WHEN** `NODE_ENV=test` i `BINGO_SQLITE_PATH` no està definit
- **THEN** no s'escriu cap fitxer a disc

### Requirement: Sense historial de partides en mode simple
El sistema SHALL NOT conservar l'historial de partides acabades en mode simple: en arrencar SHALL esborrar les partides acabades i les no modificades des de fa més de 7 dies.

#### Scenario: Partida acabada
- **WHEN** l'organitzador tanca una partida en mode simple i el servidor es reinicia
- **THEN** no apareix a cap llistat ni es pot recuperar

#### Scenario: Partida abandonada
- **WHEN** el servidor arrenca i hi ha una partida no modificada des de fa més de 7 dies
- **THEN** s'esborra

### Requirement: El mode supabase no usa SQLite
En mode supabase el sistema SHALL NOT carregar ni crear cap fitxer SQLite.

#### Scenario: Mode supabase
- **WHEN** el sistema funciona en mode supabase
- **THEN** no carrega ni crea cap fitxer SQLite
