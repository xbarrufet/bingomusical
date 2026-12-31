# application-logging Specification

## Purpose

Defineix com el servidor escriu els seus logs: format estructurat per stdout, nivells configurables, protecció dels secrets, traçabilitat de cada petició i registre dels errors inesperats.

## Requirements

### Requirement: Logs estructurats per stdout
El sistema SHALL escriure cada esdeveniment de log com una línia a stdout amb, com a mínim, `ts` (ISO 8601), `level`, `event` i els camps propis de l'esdeveniment. No SHALL escriure logs en fitxers.

#### Scenario: Esdeveniment en producció
- **WHEN** el sistema registra un esdeveniment i el format és JSON
- **THEN** escriu una única línia JSON vàlida a stdout amb `ts`, `level` i `event`

#### Scenario: Format en local
- **WHEN** el sistema s'executa en local sense `LOG_FORMAT` definit
- **THEN** cada esdeveniment s'escriu en una línia llegible amb hora, nivell, nom de l'esdeveniment i els camps

#### Scenario: Format forçat per configuració
- **WHEN** `LOG_FORMAT` val `json` o `pretty`
- **THEN** el sistema usa aquest format, sigui quin sigui l'entorn

### Requirement: Nivells de log configurables
El sistema SHALL suportar els nivells `debug`, `info`, `warn`, `error` i `silent`, i descartar els esdeveniments de nivell inferior al configurat a `LOG_LEVEL`. El nivell per defecte SHALL ser `info`, i `silent` quan `NODE_ENV` és `test`.

#### Scenario: Nivell per defecte
- **WHEN** `LOG_LEVEL` no està definit i `NODE_ENV` no és `test`
- **THEN** es registren `info`, `warn` i `error`, i es descarta `debug`

#### Scenario: Nivell restrictiu
- **WHEN** `LOG_LEVEL` val `warn`
- **THEN** només es registren `warn` i `error`

#### Scenario: Execució de tests
- **WHEN** `NODE_ENV` és `test` i `LOG_LEVEL` no està definit
- **THEN** no s'escriu cap log

#### Scenario: Valor invàlid
- **WHEN** `LOG_LEVEL` té un valor no reconegut
- **THEN** s'aplica el nivell per defecte

### Requirement: Els secrets no s'escriuen mai als logs
El sistema SHALL substituir per `[redacted]` el valor de qualsevol camp que contingui contrasenyes, `joinToken`, tokens d'accés o de refresc de Spotify, la capçalera `Authorization`, `x-tv-secret` o claus d'API, a qualsevol profunditat d'un objecte. El sistema NO SHALL registrar adreces de correu.

#### Scenario: Camp sensible a primer nivell
- **WHEN** s'intenta registrar un esdeveniment amb un camp `password` o `joinToken`
- **THEN** la línia de log conté `[redacted]` en lloc del valor

#### Scenario: Camp sensible imbricat
- **WHEN** l'esdeveniment porta un objecte que conté un token a un nivell més profund
- **THEN** aquest valor també surt com `[redacted]`

#### Scenario: Error amb dades sensibles al missatge
- **WHEN** es registra un error d'una integració externa que inclou un token a la URL o a les capçaleres
- **THEN** el token no apareix a la línia de log

### Requirement: Registre d'accés de cada petició
El sistema SHALL assignar un `requestId` únic a cada petició HTTP i registrar-ne, en acabar, el mètode, la ruta sense querystring, l'estat i la durada en mil·lisegons. Les rutes amb identificadors de partida SHALL incloure `gameId` com a camp.

#### Scenario: Petició d'API correcta
- **WHEN** acaba una petició a l'API
- **THEN** es registra un esdeveniment `http.request` de nivell `info` amb `requestId`, `method`, `path`, `status` i `durationMs`

#### Scenario: Querystring amb dades sensibles
- **WHEN** la petició porta un querystring
- **THEN** el querystring no apareix al log

#### Scenario: Ruta estàtica
- **WHEN** es serveix un fitxer estàtic de `public/`
- **THEN** la petició es registra a nivell `debug`, no `info`

#### Scenario: Peticions de polling
- **WHEN** acaba amb èxit una consulta repetitiva de l'estat de la partida, un `heartbeat` o una consulta de TV
- **THEN** es registra a nivell `debug`, perquè no ofegui els esdeveniments de negoci

#### Scenario: Gravetat segons l'estat
- **WHEN** una petició acaba amb un estat 4xx
- **THEN** es registra a nivell `warn`, i les 5xx a nivell `error`

### Requirement: Errors inesperats registrats i respostos amb 500
El sistema SHALL registrar a nivell `error`, amb missatge i stack, qualsevol error de programació d'una petició (`TypeError`, `ReferenceError`, `RangeError` o equivalents) i respondre `500` amb un missatge genèric. Els errors amb `status` i els `Error` plans amb missatge per a l'usuari SHALL mantenir el seu estat i missatge actuals, i registrar-se a nivell `warn`.

#### Scenario: Bug intern
- **WHEN** una petició provoca un `TypeError` o un altre error de programació
- **THEN** respon `500` amb un missatge genèric i es registra `http.error` a nivell `error` amb `requestId` i stack

#### Scenario: Error de domini
- **WHEN** una petició falla amb un error de domini amb estat 4xx
- **THEN** respon amb aquest estat i missatge, i es registra a nivell `warn` sense stack

#### Scenario: Missatge d'una integració pensat per a l'usuari
- **WHEN** un servei llença un `Error` pla amb un missatge com "Obre Spotify en un dispositiu actiu"
- **THEN** respon `400` amb aquest missatge, com fins ara, i es registra `http.error` a nivell `warn`

#### Scenario: JSON invàlid
- **WHEN** el cos de la petició no és JSON vàlid
- **THEN** respon `400` amb "JSON invàlid" i es registra a nivell `warn`

### Requirement: Errors absorbits visibles
El sistema SHALL registrar a nivell `warn` les fallades que absorbeix per no interrompre el flux, com ara no poder pausar Spotify en tancar una partida, no poder carregar les metadades d'una cançó o no poder pausar-la en arribar al deadline.

#### Scenario: Pausa fallida en tancar la partida
- **WHEN** l'organitzador tanca una partida en curs i Spotify no respon a la pausa
- **THEN** la partida es tanca igualment i es registra un `warn` amb `gameId` i el motiu

#### Scenario: Metadades no disponibles
- **WHEN** no es poden obtenir les metadades d'una cançó de Hitster després dels reintents
- **THEN** es registra un `warn` amb `gameId` i l'identificador de la cançó
