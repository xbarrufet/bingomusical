# spotify-integration Specification

## Purpose

Connexió del compte de Spotify de cada organitzador via OAuth, càrrega de playlists i control de la reproducció durant la partida.

## Requirements

### Requirement: Estat de la connexió amb Spotify
`GET /api/spotify/status` SHALL informar de si l’organitzador té credencials de Spotify configurades, si té una connexió guardada i quina és la Redirect URI. Quan hi ha credencials, SHALL incloure el `client_id` però mai el `client_secret`.

#### Scenario: Organitzador connectat
- **WHEN** existeix una fila a `spotify_connections` per a l’organitzador autenticat
- **THEN** la resposta indica `authenticated: true`

#### Scenario: Sense sessió o sense connexió
- **WHEN** no hi ha organitzador o no té connexió
- **THEN** la resposta indica `authenticated: false`

#### Scenario: Credencials configurades
- **WHEN** l’organitzador autenticat té credencials desades
- **THEN** la resposta indica `configured: true` i inclou el seu `client_id`, sense el secret

#### Scenario: Sense credencials
- **WHEN** no hi ha organitzador o no té credencials desades
- **THEN** la resposta indica `configured: false`, independentment de les variables d’entorn del servidor

### Requirement: Inici del flux OAuth
`GET` o `POST /api/spotify/login` SHALL generar la URL d’autorització de Spotify amb el `client_id` de l’organitzador, els scopes de reproducció i playlists i un `state` signat que inclogui l’organitzador i la ruta de retorn.

#### Scenario: Inici via POST
- **WHEN** un organitzador autenticat amb credencials fa POST
- **THEN** el sistema respon 200 amb `{ url }`

#### Scenario: Inici via GET
- **WHEN** un organitzador autenticat amb credencials fa GET
- **THEN** el sistema respon 302 cap a Spotify

#### Scenario: Spotify no configurat
- **WHEN** l’organitzador no té credencials desades
- **THEN** el sistema respon 503 amb `code: spotify_not_configured`

### Requirement: Callback OAuth segur
El callback SHALL validar la signatura i la caducitat (10 minuts) del `state` abans d’intercanviar el codi, SHALL intercanviar el codi amb les credencials de l’organitzador que figura al `state`, i SHALL redirigir a la ruta de retorn.

#### Scenario: State invàlid
- **WHEN** el `state` falta, està manipulat o ha caducat
- **THEN** el sistema respon 400 sense intercanviar cap codi

#### Scenario: L’usuari denega l’accés
- **WHEN** Spotify retorna un paràmetre `error`
- **THEN** el sistema redirigeix a la ruta de retorn amb `spotify_error`

#### Scenario: Credencials esborrades durant el flux
- **WHEN** l’organitzador del `state` ja no té credencials desades en arribar el callback
- **THEN** el sistema no intercanvia el codi i informa que cal configurar Spotify

### Requirement: Tokens de Spotify xifrats
El refresh token i el `client_secret` de Spotify SHALL emmagatzemar-se xifrats (AES-256-GCM) amb una clau dedicada obligatòria, i els access tokens SHALL cachejar-se en memòria fins a 60 s abans de caducar. El sistema SHALL NOT derivar la clau de xifratge de cap altre secret.

#### Scenario: Access token caducat
- **WHEN** Spotify respon 401 a una petició
- **THEN** el sistema descarta el token cachejat i reintenta una vegada amb un de nou

#### Scenario: Falta la clau de xifratge
- **WHEN** no hi ha `SPOTIFY_TOKEN_ENCRYPTION_KEY` configurada
- **THEN** el sistema rebutja desar o llegir secrets de Spotify i informa que falta la clau, sense recórrer a cap clau alternativa

### Requirement: Càrrega de playlists de Spotify
El sistema SHALL carregar una playlist a partir d’una URL, URI o ID de Spotify sense aplicar-hi cap rang de mida, i SHALL llistar les playlists de l’organitzador filtrades segons el joc indicat: només les que compleixen el rang del joc quan en té, i totes quan no en té.

#### Scenario: URL no vàlida
- **WHEN** l’entrada no identifica cap playlist de Spotify
- **THEN** el sistema falla amb el missatge “Introdueix una URL de playlist de Spotify vàlida”

#### Scenario: Llistat filtrat
- **WHEN** l’organitzador demana `GET /api/spotify/playlists?gameType=bingo`
- **THEN** només es retornen les playlists amb un nombre de cançons dins del rang del Bingo, amb id prefixat `spotify-`

#### Scenario: Llistat sense filtre per a un joc sense rang
- **WHEN** l’organitzador demana `GET /api/spotify/playlists?gameType=discovery`
- **THEN** es retornen totes les seves playlists amb almenys una cançó, sense filtrar per mida

#### Scenario: Llistat complet
- **WHEN** es demana `GET /api/spotify/playlists?gameType=bingo&limits=off`
- **THEN** es retornen totes les playlists amb almenys una cançó, sense filtrar per mida

#### Scenario: Sense joc indicat
- **WHEN** es demana `GET /api/spotify/playlists` sense `gameType`
- **THEN** el llistat es comporta com el del Bingo

#### Scenario: Joc desconegut
- **WHEN** `gameType` no és un joc del catàleg
- **THEN** respon 400 amb un missatge explicatiu

#### Scenario: Carregar una playlist de qualsevol mida
- **WHEN** es carrega una playlist de Spotify amb moltes o poques cançons
- **THEN** la càrrega no la rebutja per mida

### Requirement: Sincronització d’una playlist local amb Spotify
`POST /api/spotify/sync-playlist` SHALL cercar a Spotify les cançons d’una playlist local i actualitzar la playlist de Spotify associada.

#### Scenario: Playlist local desconeguda
- **WHEN** el `playlistId` no existeix
- **THEN** el sistema respon 400 “Playlist no trobada”

### Requirement: Control de la reproducció
El sistema SHALL reproduir, pausar i represa la música al dispositiu de Spotify de l’organitzador: el triat a la partida quan n’hi ha i està disponible, i si no, l’actiu.

#### Scenario: Cap dispositiu disponible
- **WHEN** Spotify no retorna cap dispositiu no restringit
- **THEN** el sistema falla demanant obrir Spotify en un dispositiu actiu

#### Scenario: Dispositiu triat a la partida
- **WHEN** la partida té un dispositiu triat disponible
- **THEN** la reproducció, la pausa i la represa s’apliquen a aquest dispositiu en lloc de l’actiu

### Requirement: Credencials de Spotify per organitzador
Cada organitzador SHALL poder desar, actualitzar i esborrar el `client_id` i el `client_secret` de la seva aplicació de Spotify Developer. El sistema SHALL guardar el `client_secret` xifrat i SHALL NOT retornar-lo mai al navegador. Les operacions requereixen sessió d'organitzador.

#### Scenario: Desar credencials
- **WHEN** un organitzador autenticat envia un `client_id` i un `client_secret` vàlids
- **THEN** el sistema les desa, el `client_secret` xifrat, i respon 200 sense incloure el secret

#### Scenario: Credencials rebutjades per Spotify
- **WHEN** Spotify no accepta el `client_id` i el `client_secret` enviats
- **THEN** el sistema respon amb un error, no desa res i no modifica les credencials ni la connexió existents

#### Scenario: Camps buits
- **WHEN** falta el `client_id`, o falta el `client_secret` i no hi ha credencials desades amb el mateix `client_id`
- **THEN** el sistema respon 400 amb un missatge que indica el camp que falta

#### Scenario: Mantenir el secret actual
- **WHEN** l'organitzador envia el mateix `client_id` que ja té desat i un `client_secret` buit
- **THEN** el sistema respon 200 i conserva el secret desat

#### Scenario: Sense sessió
- **WHEN** una petició de gestió de credencials no porta sessió d'organitzador
- **THEN** el sistema respon 401 amb `code: organizer_auth_required`

#### Scenario: Esborrar credencials
- **WHEN** l'organitzador esborra les seves credencials
- **THEN** el sistema elimina les credencials i la seva connexió amb Spotify

### Requirement: Canvi de credencials invalida la connexió
Quan un organitzador desa unes credencials amb un `client_id` diferent de l'anterior, o les esborra, el sistema SHALL eliminar la seva connexió amb Spotify i descartar els access tokens cachejats, perquè un refresh token només és vàlid amb l'aplicació que l'ha emès.

#### Scenario: Canvi de client_id
- **WHEN** un organitzador connectat desa credencials amb un `client_id` nou
- **THEN** `GET /api/spotify/status` indica `authenticated: false` i cal tornar a fer el flux OAuth

#### Scenario: Mateix client_id
- **WHEN** un organitzador torna a desar el mateix `client_id` amb un secret nou
- **THEN** la connexió existent es manté

### Requirement: Aïllament de les credencials entre organitzadors
El sistema SHALL fer servir en cada petició a Spotify, en el callback i en el refresh de tokens només les credencials de l'organitzador al qual correspon l'operació. Les credencials SHALL NOT ser llegibles des del navegador ni per altres organitzadors.

#### Scenario: Dos organitzadors amb aplicacions diferents
- **WHEN** dos organitzadors amb credencials diferents utilitzen Spotify alhora
- **THEN** cadascun s'autentica, refresca tokens i reprodueix amb la seva pròpia aplicació

#### Scenario: Lectura directa a la base de dades
- **WHEN** un client amb la clau pública de Supabase i una sessió d'organitzador intenta llegir les credencials
- **THEN** no obté cap fila

### Requirement: Formulari de credencials al pas Spotify
El pas "Spotify" de la pantalla principal SHALL mostrar un formulari de `client_id` i `client_secret` quan l'organitzador no té credencials, amb la Redirect URI per copiar. Un cop configurades, SHALL mostrar el botó de connexió. Des de la barra superior l'organitzador SHALL poder editar o esborrar les seves credencials.

#### Scenario: Sense credencials
- **WHEN** un organitzador autenticat sense credencials arriba al pas "Spotify"
- **THEN** veu el formulari de credencials i la Redirect URI, i no el botó de connexió

#### Scenario: Credencials desades
- **WHEN** l'organitzador desa unes credencials vàlides
- **THEN** el pas passa a mostrar el botó "Connectar" sense recarregar l'aplicació

#### Scenario: Secret mai mostrat
- **WHEN** l'organitzador reobre el formulari amb credencials ja desades
- **THEN** el camp del `client_secret` apareix buit i es pot deixar així per mantenir el secret actual

#### Scenario: Error en desar
- **WHEN** el sistema rebutja les credencials
- **THEN** el formulari mostra el missatge d'error i conserva el que l'organitzador havia escrit

### Requirement: Posició i durada de la reproducció
El sistema SHALL poder consultar a Spotify la posició actual (`progress_ms`) de la reproducció de l'organitzador i SHALL conèixer la durada de cada pista (`duration_ms`) per identificar-la correctament.

#### Scenario: Lectura de la posició
- **WHEN** hi ha una reproducció activa
- **THEN** el sistema obté la posició en mil·lisegons i el moment de la lectura

#### Scenario: Cap reproducció activa
- **WHEN** Spotify no retorna cap reproducció
- **THEN** el sistema ho tracta com a posició desconeguda, sense error

#### Scenario: Durada de la pista
- **WHEN** es carrega una pista de Spotify
- **THEN** la seva durada queda disponible per cercar-ne la lletra

### Requirement: Reproducció puntual d'una cançó
`POST /api/spotify/play-track` SHALL fer sonar al dispositiu Spotify actiu de l'organitzador la cançó indicada per `spotifyId` (ID, URI o URL de cançó), sense necessitat d'una partida. `POST /api/spotify/pause` SHALL pausar la reproducció.

#### Scenario: Reproducció correcta
- **WHEN** un organitzador amb Spotify connectat i un dispositiu disponible demana reproduir una cançó vàlida
- **THEN** la cançó sona al dispositiu actiu, o al primer disponible si cap no és actiu, i respon 200

#### Scenario: Sense dispositiu
- **WHEN** no hi ha cap dispositiu Spotify disponible
- **THEN** respon amb un error identificable que indica obrir Spotify en algun dispositiu

#### Scenario: Spotify no connectat
- **WHEN** l'organitzador no té Spotify connectat
- **THEN** respon 401 amb `code: spotify_auth_required` i no intenta reproduir

#### Scenario: Codi invàlid
- **WHEN** `spotifyId` no és una cançó de Spotify vàlida
- **THEN** respon 400 i no toca la reproducció

#### Scenario: Pausa
- **WHEN** l'organitzador demana pausar
- **THEN** la reproducció s'atura al dispositiu

#### Scenario: Sense sessió
- **WHEN** es crida qualsevol dels dos endpoints sense organitzador autenticat
- **THEN** respon 401 i no actua sobre Spotify
