# operating-modes Specification

## Purpose

Permet executar l'aplicació en dos modes triats per configuració: un mode local de servidor propi, amb usuaris propis i dades a SQLite, i el mode amb Supabase, amb organitzadors autenticats i dades persistents.

## Requirements

### Requirement: Selecció del mode de funcionament
El sistema SHALL llegir `BINGO_MODE` en arrencar, amb els valors `local` o `supabase`; el valor `simple` SHALL acceptar-se com a àlies temporal de `local`. Si no està definit, SHALL usar `supabase` quan `SUPABASE_URL` està definida i `local` en cas contrari. Un valor diferent SHALL fer fallar l'arrencada amb un missatge que indiqui els valors permesos.

#### Scenario: Mode explícit
- **WHEN** `BINGO_MODE=local` està definit
- **THEN** el sistema funciona en mode local encara que `SUPABASE_URL` estigui definida

#### Scenario: Mode per defecte amb Supabase configurat
- **WHEN** `BINGO_MODE` no està definit i `SUPABASE_URL` sí
- **THEN** el sistema funciona en mode supabase

#### Scenario: Mode per defecte sense Supabase
- **WHEN** `BINGO_MODE` i `SUPABASE_URL` no estan definits
- **THEN** el sistema funciona en mode local

#### Scenario: Àlies simple
- **WHEN** `BINGO_MODE=simple`
- **THEN** el sistema funciona en mode local

#### Scenario: Valor invàlid
- **WHEN** `BINGO_MODE` té un valor diferent de `local`, `simple` o `supabase`
- **THEN** l'arrencada falla indicant els valors permesos

### Requirement: Consulta del mode
`GET /api/mode` SHALL retornar el mode actiu (`local` o `supabase`) sense requerir autenticació.

#### Scenario: Consulta en mode simple
- **WHEN** el sistema funciona en mode local (o amb l'àlies simple) i es crida `GET /api/mode`
- **THEN** la resposta indica `mode: local`

### Requirement: Abast dels requisits d'autenticació i de credencials
Els requisits de `organizer-auth` que depenen de Supabase (configuració pública de Supabase, Google, correu/contrasenya de Supabase) SHALL aplicar-se només en mode supabase; els de `local-accounts` només en mode local. Els requisits de credencials de Spotify per organitzador (desar, esborrar, aïllar i canviar credencials, formulari i xifratge) SHALL aplicar-se als dos modes.

#### Scenario: Rutes d'autenticació en mode simple
- **WHEN** el sistema funciona en mode local
- **THEN** no exposa la configuració de Supabase ni accepta tokens de Supabase

#### Scenario: Credencials per organitzador en mode simple
- **WHEN** un usuari autenticat fa `PUT` a `/api/spotify/credentials` en mode local
- **THEN** les credencials es desen xifrades associades a aquest usuari, com en mode supabase

### Requirement: El mode supabase no canvia
El mode supabase SHALL mantenir el comportament actual d'autenticació (Google i correu/contrasenya), credencials per organitzador, persistència i desplegament.

#### Scenario: Mode supabase
- **WHEN** el sistema funciona en mode supabase
- **THEN** tots els requisits d'`organizer-auth` i de credencials per organitzador de `spotify-integration` s'apliquen sense canvis

### Requirement: Ubicació del fitxer SQLite
El camí del fitxer SQLite SHALL ser el de `BINGO_SQLITE_PATH` i, si no està definit, `data/bingo.sqlite`; amb `NODE_ENV=test` SHALL ser una base en memòria.

#### Scenario: Camí del fitxer
- **WHEN** `BINGO_SQLITE_PATH` està definit
- **THEN** el sistema crea i fa servir aquest fitxer

#### Scenario: Tests
- **WHEN** `NODE_ENV=test` i `BINGO_SQLITE_PATH` no està definit
- **THEN** no s'escriu cap fitxer a disc

### Requirement: El mode supabase no usa SQLite
En mode supabase el sistema SHALL NOT carregar ni crear cap fitxer SQLite.

#### Scenario: Mode supabase
- **WHEN** el sistema funciona en mode supabase
- **THEN** no carrega ni crea cap fitxer SQLite

### Requirement: Credencials de Spotify per usuari en mode local
En mode local el Client ID, el Client Secret i el refresh token de Spotify SHALL desar-se a SQLite associats a l'usuari registrat i xifrats amb AES-256-GCM (Client Secret i refresh token). La connexió SHALL sobreviure a un reinici i `GET /api/spotify/status` SHALL NOT retornar mai el secret ni el refresh token. El sistema SHALL NOT llegir credencials de Spotify de variables d'entorn ni de fitxers.

#### Scenario: Connexió que sobreviu un reinici
- **WHEN** un usuari connecta Spotify i el servidor es reinicia
- **THEN** `GET /api/spotify/status` d'aquest usuari continua indicant `authenticated: true`

#### Scenario: Aïllament entre usuaris
- **WHEN** dos usuaris tenen credencials diferents
- **THEN** cadascun només veu i fa servir les seves

#### Scenario: Secrets xifrats a disc
- **WHEN** es consulta la taula de credencials de SQLite
- **THEN** el Client Secret i el refresh token no apareixen en clar

### Requirement: Clau de xifratge i secret d'state en mode local
`SPOTIFY_TOKEN_ENCRYPTION_KEY` i `SPOTIFY_STATE_SECRET` SHALL llegir-se de l'entorn. En mode local, si falten, el sistema SHALL generar-los aleatòriament, desar-los a `data/` amb permisos 0600 i reutilitzar-los en arrencades següents. En mode supabase SHALL seguir sent obligatoris.

#### Scenario: Primera arrencada local
- **WHEN** el mode local arrenca sense aquestes variables
- **THEN** es generen i es desen amb permisos 0600 i l'aplicació funciona

#### Scenario: Mode supabase sense variables
- **WHEN** el mode supabase arrenca sense aquestes variables
- **THEN** no se'n genera cap i el xifratge falla amb un error explícit

### Requirement: Pantalla d'inici del mode local
En mode local la pantalla d'inici SHALL mostrar login i registre amb nom d'usuari i contrasenya (el registre només si l'alta està oberta), sense Google ni la llibreria de Supabase. Un cop autenticat, SHALL mostrar la guia de credencials de Spotify, després «Connecta Spotify» i, un cop connectat, «Nova Partida», igual que en mode supabase.

#### Scenario: Sense sessió
- **WHEN** un visitant obre la pantalla d'inici en mode local
- **THEN** veu el login i, si l'alta és oberta, el registre; cap botó de Google

#### Scenario: Sense credencials de Spotify
- **WHEN** l'usuari autenticat no ha desat credencials
- **THEN** veu el formulari de credencials de Spotify

#### Scenario: Spotify connectat
- **WHEN** l'usuari té Spotify connectat
- **THEN** veu «Nova Partida»

### Requirement: Allotjament propi del mode local
El mode local SHALL poder executar-se com a un procés Node de llarga durada, sense dependre de Vercel ni de Supabase, i el repo SHALL incloure un `Dockerfile`, un `.env.example` amb les variables del mode local i instruccions per a arrencar-lo. `@supabase/supabase-js` SHALL ser una dependència opcional que el mode local no necessita instal·lar.

#### Scenario: Arrencada sense Supabase
- **WHEN** s'arrenca el servidor en mode local sense `@supabase/supabase-js` instal·lat
- **THEN** el servidor arrenca i `GET /api/health` respon 200

#### Scenario: Contenidor
- **WHEN** es construeix la imatge del `Dockerfile` i s'arrenca amb un volum a `/data`
- **THEN** l'aplicació queda disponible i usuaris, partides i credencials persisteixen entre reinicis

### Requirement: Dades persistides a SQLite en mode local
En mode local el sistema SHALL desar a SQLite els usuaris, les sessions, les credencials de Spotify, les partides (jugadors, cartrons, extraccions i reproducció), la cache de lletres i les sessions de TV, sense cap servidor de base de dades.

#### Scenario: Reinici del servidor
- **WHEN** el servidor es reinicia en mode local amb una partida en curs
- **THEN** la partida continua existint amb els seus jugadors, cartrons i extraccions, i el seu propietari encara pot iniciar sessió i controlar-la

#### Scenario: Lletres reutilitzades entre reinicis
- **WHEN** es demana la lletra d'una cançó ja consultada abans d'un reinici
- **THEN** el sistema la serveix de la cache sense tornar a consultar LRCLIB

#### Scenario: Sessió de Karaoke d'una versió anterior
- **WHEN** el servidor arrenca en mode local i troba una partida de tipus `karaoke` d'una versió anterior
- **THEN** la purga i no la mostra a les partides obertes

### Requirement: Sense historial de partides en mode local
El sistema SHALL NOT conservar l'historial de partides acabades en mode local: en arrencar SHALL esborrar les partides acabades i les no modificades des de fa més de 7 dies. Els usuaris i les seves credencials SHALL NOT esborrar-se.

#### Scenario: Partida acabada
- **WHEN** l'organitzador tanca una partida en mode local i el servidor es reinicia
- **THEN** no apareix a cap llistat ni es pot recuperar

#### Scenario: Usuaris conservats
- **WHEN** el servidor arrenca i fa la neteja de partides
- **THEN** els usuaris i les seves credencials de Spotify es mantenen
