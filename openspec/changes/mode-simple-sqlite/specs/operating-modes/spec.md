## REMOVED Requirements

### Requirement: Partides i lletres només en memòria en mode simple
**Reason**: El mode simple passa a desar l'estat en un fitxer SQLite perquè sobrevisqui a reinicis i actualitzacions.
**Migration**: Vegeu «Partides, lletres i sessions de TV persistides a SQLite en mode simple». En producció cal muntar un volum al camí del fitxer (al Docker, `/data`).

## ADDED Requirements

### Requirement: Partides, lletres i sessions de TV persistides a SQLite en mode simple
En mode simple el sistema SHALL desar les partides (jugadors, cartrons, extraccions, reproducció i cua de Karaoke), la cache de lletres i les sessions de TV en un fitxer SQLite, sense cap servidor de base de dades.

#### Scenario: Reinici del servidor
- **WHEN** el servidor es reinicia en mode simple amb una partida en curs
- **THEN** la partida continua existint amb els seus jugadors, cartrons i extraccions i es pot seguir jugant

#### Scenario: Lletres reutilitzades entre reinicis
- **WHEN** es demana la lletra d'una cançó ja consultada abans d'un reinici
- **THEN** el sistema la serveix de la cache sense tornar a consultar LRCLIB

### Requirement: Ubicació del fitxer SQLite
El camí del fitxer SQLite SHALL ser el de `BINGO_SQLITE_PATH` i, si no està definit, `data/bingo.sqlite`; amb `NODE_ENV=test` SHALL ser una base en memòria.

#### Scenario: Camí del fitxer
- **WHEN** `BINGO_SQLITE_PATH` està definit
- **THEN** el sistema crea i fa servir aquest fitxer

#### Scenario: Tests
- **WHEN** `NODE_ENV=test` i `BINGO_SQLITE_PATH` no està definit
- **THEN** no s'escriu cap fitxer a disc

### Requirement: Sense historial de partides en mode simple
El sistema SHALL NOT conservar l'historial de partides acabades en mode simple: en arrencar SHALL esborrar les partides acabades i les no modificades des de fa més de 7 dies.

#### Scenario: Partida acabada
- **WHEN** l'organitzador tanca una partida en mode simple i el servidor es reinicia
- **THEN** no apareix a cap llistat ni es pot recuperar

#### Scenario: Partida abandonada
- **WHEN** el servidor arrenca i hi ha una partida no modificada des de fa més de 7 dies
- **THEN** s'esborra

### Requirement: El mode supabase no usa SQLite
En mode supabase el sistema SHALL NOT carregar ni crear cap fitxer SQLite.

#### Scenario: Mode supabase
- **WHEN** el sistema funciona en mode supabase
- **THEN** no carrega ni crea cap fitxer SQLite
