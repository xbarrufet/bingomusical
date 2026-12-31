## ADDED Requirements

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
