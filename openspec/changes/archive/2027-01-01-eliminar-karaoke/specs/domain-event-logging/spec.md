# Spec Delta

## MODIFIED Requirements

### Requirement: Esdeveniments del cicle de vida de la partida
El sistema SHALL registrar `game.created`, `game.started`, `game.paused`, `game.resumed` i `game.closed` a nivell `info`. `game.created` SHALL incloure el tipus de joc, el nombre de cançons i el nombre de jugadors preconfigurats.

#### Scenario: Partida creada
- **WHEN** l'organitzador crea una partida de qualsevol tipus, inclòs Descobriment
- **THEN** es registra `game.created` amb `gameId`, `gameType`, `organizerId` i `songCount`

#### Scenario: Partida iniciada
- **WHEN** una partida passa a l'estat `playing`
- **THEN** es registra `game.started` amb el nombre de jugadors connectats

#### Scenario: Pausa, represa i tancament
- **WHEN** l'organitzador, o una TV vinculada, pausa, reprèn o tanca la partida
- **THEN** es registra l'esdeveniment corresponent amb `gameId` i l'origen (`organizer` o `tv`)

#### Scenario: Canvi de playlist o de dispositiu
- **WHEN** es canvia la playlist o el dispositiu de Spotify d'una partida
- **THEN** es registra `game.playlist_changed` o `game.device_changed` amb `gameId`

## REMOVED Requirements

### Requirement: Esdeveniments de Karaoke
**Reason**: S'elimina Karaoke sencer; els esdeveniments `karaoke.requested`, `karaoke.cancelled` i `karaoke.played` ja no es generen.
**Migration**: Cap. Els registres antics es conserven tal com són.
