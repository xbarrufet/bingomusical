# Spec Delta

## ADDED Requirements

### Requirement: Smart TV Carrera mostra l’entrada abans de començar
Abans de començar una partida Carrera, Smart TV SHALL mostrar el QR d’entrada i els jugadors apuntats a la columna dreta segons el patró de lobby compartit.

#### Scenario: Lobby Carrera
- **WHEN** la partida Carrera és al lobby
- **THEN** Smart TV mostra el QR a la part superior dreta i els jugadors apuntats a sota

#### Scenario: Arriba un jugador nou
- **WHEN** un jugador s’apunta al lobby Carrera
- **THEN** Smart TV afegeix el jugador a la llista sense recarregar la pantalla

### Requirement: Smart TV Carrera distribueix la informació de partida
Durant una partida Carrera, Smart TV SHALL mostrar l’estat de reproducció a dalt a l’esquerra, la cua de respostes a baix a l’esquerra i la puntuació de tots els jugadors a la dreta.

#### Scenario: Cançó sona
- **WHEN** una cançó de Carrera està en reproducció
- **THEN** la zona superior esquerra indica que la cançó sona, la zona inferior esquerra mostra l’estat de la cua i la columna dreta mostra el marcador

#### Scenario: Administrador valida una resposta
- **WHEN** una resposta queda marcada correcta o incorrecta
- **THEN** Smart TV actualitza en directe la cua, l’estat de reproducció i les puntuacions segons l’estat de Carrera

#### Scenario: Cançó pausada per adjudicar
- **WHEN** un jugador obté el torn i la cançó queda pausada
- **THEN** la zona superior esquerra indica la pausa i la zona inferior esquerra mostra el jugador amb torn i les respostes pendents

#### Scenario: Títol encara ocult
- **WHEN** l’administrador encara no ha validat cap resposta correcta per a la cançó actual
- **THEN** Smart TV no mostra el títol ni l’artista de la cançó

#### Scenario: Resposta incorrecta amb més respostes pendents
- **WHEN** l’administrador marca una resposta incorrecta i encara hi ha respostes pendents
- **THEN** Smart TV manté ocults el títol, l’artista i la lletra mentre dona el torn al següent jugador

#### Scenario: Resposta correcta revela la cançó
- **WHEN** l’administrador marca una resposta correcta
- **THEN** Smart TV mostra la targeta sencera amb el títol, l’artista i la lletra disponible
