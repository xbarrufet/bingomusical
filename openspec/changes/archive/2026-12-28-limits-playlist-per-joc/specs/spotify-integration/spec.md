## MODIFIED Requirements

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
