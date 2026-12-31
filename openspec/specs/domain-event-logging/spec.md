# domain-event-logging Specification

## Purpose

Fixa quins esdeveniments de negoci i d'integracions externes registra el sistema i quins camps porta cadascun, perquè es pugui reconstruir el desenvolupament d'una partida a partir dels logs.

## Requirements

### Requirement: Camps comuns dels esdeveniments de partida
Tot esdeveniment relacionat amb una partida SHALL incloure `gameId` i `gameType`, i `playerId` i `playerName` quan hi intervé un jugador. Els identificadors de l'organitzador SHALL registrar-se com a `organizerId`, mai amb el correu.

#### Scenario: Esdeveniment amb jugador
- **WHEN** un jugador fa una acció dins d'una partida
- **THEN** l'esdeveniment porta `gameId`, `gameType`, `playerId` i `playerName`

#### Scenario: Esdeveniment de l'organitzador
- **WHEN** l'organitzador fa una acció sobre una partida
- **THEN** l'esdeveniment porta `gameId` i `organizerId`, i cap adreça de correu

### Requirement: Esdeveniments d'autenticació
El sistema SHALL registrar `auth.register`, `auth.login`, `auth.login_failed`, `auth.login_blocked` i `auth.logout` amb l'identificador d'usuari i, si en té, la IP. Un login fallit SHALL registrar-se a nivell `warn` i NO SHALL incloure la contrasenya. En mode Supabase, un token rebutjat SHALL registrar-se com a `auth.token_rejected`.

#### Scenario: Login correcte
- **WHEN** un usuari inicia sessió amb èxit
- **THEN** es registra `auth.login` a nivell `info` amb `userId`

#### Scenario: Login fallit
- **WHEN** les credencials són incorrectes
- **THEN** es registra `auth.login_failed` a nivell `warn` amb el nom d'usuari i la IP, sense contrasenya

#### Scenario: Bloqueig per intents
- **WHEN** un usuari supera el límit d'intents fallits
- **THEN** es registra `auth.login_blocked` a nivell `warn` amb el nom d'usuari i la IP

#### Scenario: Accés d'organitzador denegat
- **WHEN** una petició d'organitzador es rebutja per falta de sessió o de permisos sobre la partida
- **THEN** es registra `auth.unauthorized` (401) o `auth.forbidden` (403) a nivell `warn` amb `gameId` i, si es coneix, `organizerId`

#### Scenario: Registre i tancament de sessió
- **WHEN** un usuari es registra o tanca la sessió
- **THEN** es registra `auth.register` o `auth.logout` amb `userId`

### Requirement: Esdeveniments del cicle de vida de la partida
El sistema SHALL registrar `game.created`, `game.started`, `game.paused`, `game.resumed` i `game.closed` a nivell `info`. `game.created` SHALL incloure el tipus de joc, el nombre de cançons i el nombre de jugadors preconfigurats.

#### Scenario: Partida creada
- **WHEN** l'organitzador crea una partida de qualsevol tipus, inclosos Karaoke i Descobriment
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

### Requirement: Esdeveniments de jugadors
El sistema SHALL registrar `player.joined` quan un jugador s'apunta per primera vegada, `player.reconnected` quan torna a entrar i `player.join_rejected` quan se'l rebutja, amb el motiu (`name_taken`, `game_full`, `invalid_token`, `unknown_player`). `player.join_rejected` SHALL registrar-se a nivell `warn`.

#### Scenario: Jugador nou
- **WHEN** un jugador s'apunta a una partida amb un nom lliure
- **THEN** es registra `player.joined` amb `gameId`, `playerId` i `playerName`

#### Scenario: Reconnexió
- **WHEN** un jugador existent torna a entrar amb el seu token
- **THEN** es registra `player.reconnected` amb `playerId`

#### Scenario: Nom duplicat
- **WHEN** un jugador intenta entrar amb un nom ja en ús
- **THEN** es registra `player.join_rejected` amb motiu `name_taken`

#### Scenario: Token invàlid
- **WHEN** un jugador presenta un `joinToken` incorrecte
- **THEN** es registra `player.join_rejected` amb motiu `invalid_token`, sense el valor del token

### Requirement: Cartró generat
El sistema SHALL registrar `card.generated` cada vegada que es crea el cartró o taulell d'un jugador, amb `gameId`, `playerId` i el moment que l'ha provocat (`start` o `late_join`).

#### Scenario: Cartrons a l'inici
- **WHEN** una partida de bingo o Hitster comença i es creen els cartrons dels jugadors connectats
- **THEN** es registra un `card.generated` per jugador amb origen `start`

#### Scenario: Jugador que entra amb la partida iniciada
- **WHEN** un jugador entra a una partida ja iniciada i rep el cartró
- **THEN** es registra `card.generated` amb origen `late_join`

### Requirement: Esdeveniments de cançons
El sistema SHALL registrar `song.drawn` quan s'extreu una cançó i `song.revealed` quan es revela, amb `gameId`, el número d'ordre i el número a la playlist. El sistema SHALL registrar `song.play_failed` a nivell `warn` quan Spotify no pot reproduir-la.

#### Scenario: Cançó extreta
- **WHEN** l'organitzador extreu una cançó
- **THEN** es registra `song.drawn` amb `gameId`, `number`, `playlistNumber` i `title`

#### Scenario: Cançó revelada
- **WHEN** l'organitzador, o la TV, revela la cançó
- **THEN** es registra `song.revealed` amb `gameId` i `number`

#### Scenario: Reproducció fallida
- **WHEN** Spotify rebutja la reproducció d'una cançó extreta
- **THEN** es registra `song.play_failed` amb `gameId` i el motiu

### Requirement: Esdeveniments de les rondes de Hitster
El sistema SHALL registrar `hitster.round_prepared`, `hitster.round_failed`, `hitster.answer`, `hitster.answer_validated`, `hitster.round_deadline`, `hitster.round_revealed` i `hitster.round_confirmed`, amb `gameId`, el color i el tipus de pregunta. `hitster.round_failed` SHALL registrar-se a nivell `warn` amb el motiu.

#### Scenario: Ronda preparada
- **WHEN** es prepara una nova pregunta
- **THEN** es registra `hitster.round_prepared` amb `gameId`, `color`, `questionType` i la durada de la preparació

#### Scenario: Preparació fallida
- **WHEN** la preparació d'una ronda falla
- **THEN** es registra `hitster.round_failed` amb `gameId` i el missatge d'error

#### Scenario: Resposta d'un jugador
- **WHEN** un jugador envia la seva resposta
- **THEN** es registra `hitster.answer` amb `gameId`, `playerId` i, si és automàtic, `automaticCorrect`

#### Scenario: Validació i confirmació
- **WHEN** l'organitzador valida una resposta o confirma la ronda
- **THEN** es registra `hitster.answer_validated` amb `playerId` i `correct`, o `hitster.round_confirmed`

#### Scenario: Revisió de dades de Hitster Custom
- **WHEN** l'organitzador edita o confirma les dades d'una cançó de Hitster Custom
- **THEN** es registra `hitster.data_edited` o `hitster.data_confirmed` amb `gameId` i `spotifyId`

#### Scenario: Deadline i revelació
- **WHEN** s'acaba el temps de resposta o es revela la ronda
- **THEN** es registra `hitster.round_deadline` o `hitster.round_revealed` amb `gameId`

### Requirement: Esdeveniments de Karaoke
El sistema SHALL registrar `karaoke.requested`, `karaoke.cancelled` i `karaoke.played` amb `gameId`, `playerId` quan en tingui, i la cançó.

#### Scenario: Cançó demanada
- **WHEN** un jugador o l'organitzador afegeix una cançó a la cua
- **THEN** es registra `karaoke.requested` amb `gameId`, `playerId` i el títol

#### Scenario: Cançó cancel·lada o reproduïda
- **WHEN** es treu una cançó de la cua o es posa en reproducció
- **THEN** es registra `karaoke.cancelled` o `karaoke.played` amb `gameId`

### Requirement: Esdeveniments de TV
El sistema SHALL registrar `tv.paired` quan una TV es vincula a una partida i `tv.action_rejected` a nivell `warn` quan se'n rebutja una acció, amb `gameId` i el motiu.

#### Scenario: TV vinculada
- **WHEN** una TV es vincula amb un codi vàlid
- **THEN** es registra `tv.paired` amb `gameId`

#### Scenario: Codi invàlid
- **WHEN** es vincula amb un codi invàlid o caducat
- **THEN** es registra `tv.pair_failed` a nivell `warn`

#### Scenario: Acció no permesa
- **WHEN** una TV intenta una acció que no té permesa o sobre una altra partida
- **THEN** es registra `tv.action_rejected` amb `gameId` i `action`, sense el `x-tv-secret`

### Requirement: Integracions externes
El sistema SHALL registrar les crides fallides, els reintents i les respostes `429` de Spotify, LRCLIB, MusicBrainz i TMDB amb el nom del servei, l'estat i el temps d'espera, i les crides correctes només a nivell `debug`. Els logs actuals de Spotify i MusicBrainz SHALL emetre's mitjançant el mateix logger.

#### Scenario: Límit de peticions
- **WHEN** una API externa respon `429`
- **THEN** es registra `external.rate_limited` a nivell `warn` amb `service` i, si hi és, `retryAfterMs`

#### Scenario: Error d'una API externa
- **WHEN** una crida a Spotify, LRCLIB, MusicBrainz o TMDB falla
- **THEN** es registra `external.error` a nivell `warn` amb `service`, `status` i el missatge, sense credencials

#### Scenario: Detall de reproducció de Spotify
- **WHEN** es fa una petició de play o seek a Spotify
- **THEN** es registra a nivell `debug`, i només es veu si `LOG_LEVEL` és `debug`
