# spotify-integration Specification

## Purpose

Connexió del compte de Spotify de cada organitzador via OAuth, càrrega de playlists i control de la reproducció durant la partida.

## Requirements

### Requirement: Estat de la connexió amb Spotify
`GET /api/spotify/status` SHALL informar de si Spotify està configurat al servidor, si l’organitzador té una connexió guardada i quina és la Redirect URI.

#### Scenario: Organitzador connectat
- **WHEN** existeix una fila a `spotify_connections` per a l’organitzador autenticat
- **THEN** la resposta indica `authenticated: true`

#### Scenario: Sense sessió o sense connexió
- **WHEN** no hi ha organitzador o no té connexió
- **THEN** la resposta indica `authenticated: false`

### Requirement: Inici del flux OAuth
`GET` o `POST /api/spotify/login` SHALL generar la URL d’autorització de Spotify amb els scopes de reproducció i playlists i un `state` signat que inclogui l’organitzador i la ruta de retorn.

#### Scenario: Inici via POST
- **WHEN** un organitzador autenticat fa POST
- **THEN** el sistema respon 200 amb `{ url }`

#### Scenario: Inici via GET
- **WHEN** un organitzador autenticat fa GET
- **THEN** el sistema respon 302 cap a Spotify

#### Scenario: Spotify no configurat
- **WHEN** falten `SPOTIFY_CLIENT_ID` o `SPOTIFY_CLIENT_SECRET`
- **THEN** el sistema respon 503 amb `code: spotify_not_configured`

### Requirement: Callback OAuth segur
El callback SHALL validar la signatura i la caducitat (10 minuts) del `state` abans d’intercanviar el codi, i SHALL redirigir a la ruta de retorn.

#### Scenario: State invàlid
- **WHEN** el `state` falta, està manipulat o ha caducat
- **THEN** el sistema respon 400 sense intercanviar cap codi

#### Scenario: L’usuari denega l’accés
- **WHEN** Spotify retorna un paràmetre `error`
- **THEN** el sistema redirigeix a la ruta de retorn amb `spotify_error`

### Requirement: Tokens de Spotify xifrats
El refresh token de Spotify SHALL emmagatzemar-se xifrat (AES-256-GCM) a `spotify_connections`, i els access tokens SHALL cachejar-se en memòria fins a 60 s abans de caducar.

#### Scenario: Access token caducat
- **WHEN** Spotify respon 401 a una petició
- **THEN** el sistema descarta el token cachejat i reintenta una vegada amb un de nou

### Requirement: Càrrega de playlists de Spotify
El sistema SHALL carregar una playlist a partir d’una URL, URI o ID de Spotify i SHALL llistar les playlists de l’organitzador amb entre el mínim i el màxim de cançons permès.

#### Scenario: URL no vàlida
- **WHEN** l’entrada no identifica cap playlist de Spotify
- **THEN** el sistema falla amb el missatge “Introdueix una URL de playlist de Spotify vàlida”

#### Scenario: Llistat filtrat
- **WHEN** l’organitzador demana `GET /api/spotify/playlists`
- **THEN** només es retornen les playlists amb un nombre de cançons dins del rang configurat, amb id prefixat `spotify-`

### Requirement: Sincronització d’una playlist local amb Spotify
`POST /api/spotify/sync-playlist` SHALL cercar a Spotify les cançons d’una playlist local i actualitzar la playlist de Spotify associada.

#### Scenario: Playlist local desconeguda
- **WHEN** el `playlistId` no existeix
- **THEN** el sistema respon 400 “Playlist no trobada”

### Requirement: Control de la reproducció
El sistema SHALL reproduir, pausar i represa la música al dispositiu actiu de Spotify de l’organitzador.

#### Scenario: Cap dispositiu disponible
- **WHEN** Spotify no retorna cap dispositiu no restringit
- **THEN** el sistema falla demanant obrir Spotify en un dispositiu actiu
