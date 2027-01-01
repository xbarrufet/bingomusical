# Spec Delta

## MODIFIED Requirements

### Requirement: Dades persistides a SQLite en mode local
En mode local el sistema SHALL desar a SQLite els usuaris, les sessions, les credencials de Spotify, les partides (jugadors, cartrons, extraccions i reproducció), la cache de lletres i les sessions de TV, sense cap servidor de base de dades.

#### Scenario: Reinici del servidor
- **WHEN** el servidor es reinicia en mode local amb una partida en curs
- **THEN** la partida continua existint amb els seus jugadors, cartrons i extraccions, i el seu propietari encara pot iniciar sessió i controlar-la

#### Scenario: Lletres reutilitzades entre reinicis
- **WHEN** es demana la lletra d'una cançó ja consultada abans d'un reinici
- **THEN** el sistema la serveix de la cache sense tornar a consultar LRCLIB

#### Scenario: Sessió de Karaoke d'una versió anterior
- **WHEN** el servidor arrenca en mode local i troba una partida de tipus `karaoke` d'una versió anterior
- **THEN** la purga i no la mostra a les partides obertes
