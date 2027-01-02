# player-session Specification

## Purpose

Entrada dels jugadors a una partida amb nom, identificació per token, presència i marcatge del cartró.

## Requirements

### Requirement: Registre d’un jugador
`POST /api/games/:id/join` SHALL registrar un jugador pel seu nom (espais normalitzats) i retornar-ne l’identificador, un `joinToken` secret, el cartró i la vista de jugador de la partida. La partida admet com a màxim 40 jugadors. Quan la partida és `playing`, SHALL acceptar tant jugadors nous com jugadors existents.

#### Scenario: Jugador nou
- **WHEN** el nom no està en ús i la partida és en `lobby`
- **THEN** es crea el jugador, es genera el `joinToken` (només es desa el seu hash) i es marca com a connectat

#### Scenario: Nom duplicat
- **WHEN** la partida és en `lobby`, el nom ja existeix (sense distingir majúscules) i no es presenta cap identificador de jugador
- **THEN** respon 409 demanant triar un altre nom

#### Scenario: Jugador desconegut
- **WHEN** no hi ha nom ni jugador identificable
- **THEN** respon 400

#### Scenario: Partida ja començada
- **WHEN** la partida és `playing` i el nom no existeix a la partida
- **THEN** es crea el jugador, se li genera un cartró aleatori amb marcades les caselles de les cançons ja extretes, i es retornen el cartró i un nou `joinToken`

#### Scenario: Nom existent amb la partida en curs
- **WHEN** la partida és `playing` i el nom (sense distingir majúscules) ja existeix a la partida
- **THEN** es retorna el cartró original d’aquest jugador amb marcades les caselles de les cançons ja extretes, i un nou `joinToken`

#### Scenario: Nom existent sense cartró
- **WHEN** la partida és `playing` i el nom existeix però el jugador mai va rebre cartró
- **THEN** se li genera un cartró aleatori amb les cançons ja extretes marcades

#### Scenario: Partida plena
- **WHEN** la partida és `playing`, el nom no existeix i ja hi ha 40 jugadors
- **THEN** respon 409 indicant que la partida és plena

### Requirement: Reconnexió amb token
Un jugador ja registrat SHALL reconnectar presentant el seu `joinToken`. Si la partida és `playing` i entra només amb el nom, SHALL rebre un nou `joinToken` que invalida l’anterior.

#### Scenario: Token correcte
- **WHEN** el jugador torna amb el seu id i token
- **THEN** recupera el seu registre i cartró sense duplicar-se

#### Scenario: Token invàlid
- **WHEN** el token falta o no coincideix amb el hash desat
- **THEN** respon 401 amb `code: participant_auth_required`

#### Scenario: Recuperació per nom
- **WHEN** la partida és `playing` i el jugador no envia id ni token però el nom coincideix amb un jugador existent
- **THEN** se li emet un nou `joinToken` que substitueix l’anterior; el dispositiu anterior rep 401 en el següent heartbeat o marcatge

### Requirement: Presència
`POST /api/games/:id/heartbeat` SHALL actualitzar l’última activitat del jugador; un jugador es considera connectat si ha tingut activitat en els últims 30 segons.

#### Scenario: Heartbeat vàlid
- **WHEN** s’envia id i token correctes
- **THEN** respon 200 `{ ok: true }`

#### Scenario: Heartbeat invàlid
- **WHEN** el token no és vàlid
- **THEN** respon 401 amb `code: participant_auth_required`

### Requirement: Marcatge de caselles
`POST /api/games/:id/mark` SHALL permetre al jugador marcar o desmarcar una casella del seu cartró.

#### Scenario: Casella normal
- **WHEN** el jugador autenticat envia l’id d’una casella amb cançó
- **THEN** la marca es desa i es retorna `{ ok, cell }`

#### Scenario: Casella buida o inexistent
- **WHEN** la casella no existeix o és buida
- **THEN** respon 404 “Casella no trobada”

### Requirement: Cançons extretes marcades en entrar tard
Quan un jugador entra o recupera la sessió amb la partida `playing`, el cartró retornat SHALL tenir marcada cada casella amb una cançó ja extreta, conservant les marques manuals que el jugador ja tingués.

#### Scenario: Cançons extretes abans de l’entrada
- **WHEN** ja s’han extret les cançons amb número 3 i 17 i el jugador entra
- **THEN** les caselles del seu cartró amb aquests números apareixen marcades

#### Scenario: Marques manuals prèvies
- **WHEN** un jugador existent amb una casella marcada manualment recupera el cartró
- **THEN** aquesta casella continua marcada, a més de les de les cançons extretes

### Requirement: Partida finalitzada
Quan la partida està `finished`, la vista de jugador autenticat SHALL rebre l'estat final i un `playerOutcome` autoritatiu (`winner` o `participant`) en la mateixa resposta. El player SHALL mostrar el missatge final a partir d'aquest resultat, sense inferir la victòria de puntuacions o classificacions. El jugador no SHALL poder entrar ni marcar caselles.

#### Scenario: Jugador connectat quan es tanca
- **WHEN** l'organitzador tanca la partida mentre el jugador la té oberta
- **THEN** en el proper refresc la seva pantalla mostra "Partida finalitzada" i deixa de fer heartbeat

#### Scenario: Entrada a partida tancada
- **WHEN** un jugador intenta entrar (`join`) a una partida `finished`
- **THEN** respon 409 i es mostra "Partida finalitzada"

#### Scenario: Marcatge en partida tancada
- **WHEN** un jugador intenta marcar una casella d'una partida `finished`
- **THEN** respon 409

#### Scenario: Pantalla de TV
- **WHEN** la pantalla de TV consulta una partida `finished`
- **THEN** mostra "Partida finalitzada"

#### Scenario: Resposta final del guanyador
- **WHEN** un jugador consulta una partida `finished` amb el seu identificador
- **THEN** la mateixa resposta inclou `status: finished` i `playerOutcome: winner` si el servidor l'ha declarat guanyador

#### Scenario: Resposta final d’un altre participant
- **WHEN** un jugador consulta una partida `finished` amb el seu identificador i no ha guanyat
- **THEN** la mateixa resposta inclou `status: finished` i `playerOutcome: participant`

#### Scenario: Player mostra el resultat autoritatiu
- **WHEN** el player rep `status: finished` i `playerOutcome: winner`
- **THEN** mostra «Felicitats, has guanyat !!!!» i confeti; si rep `participant`, mostra el missatge final sense confeti

#### Scenario: Classificació final de Carrera
- **WHEN** un player de Carrera rep l'estat `finished`
- **THEN** la mateixa resposta inclou també la classificació final completa i el player la mostra

#### Scenario: Tornar a buscar una sala
- **WHEN** el player veu la pantalla final
- **THEN** el logo enllaça a l'entrada `/player` per buscar una altra sala
