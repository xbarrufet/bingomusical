# Spec Delta

## MODIFIED Requirements

### Requirement: Creació de partida
`POST /api/games` SHALL crear una partida en estat `lobby` amb un codi de sala de 6 caràcters hexadecimals en majúscules, per a un organitzador autenticat. La petició pot indicar el tipus de joc (`gameType`, per defecte `bingo`) i la seva configuració (`config`); tots dos es desen amb la partida i es retornen a la resposta.

#### Scenario: Creació correcta
- **WHEN** l'organitzador envia una playlist vàlida i camps de cartró
- **THEN** respon 201 amb la partida, `status: lobby`, el codi de sala, l'organitzador com a amfitrió, `gameType` i `config`

#### Scenario: Playlist no vàlida o fora de rang
- **WHEN** la playlist no existeix o no té entre el mínim i el màxim de cançons
- **THEN** respon 400 amb un missatge explicatiu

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
