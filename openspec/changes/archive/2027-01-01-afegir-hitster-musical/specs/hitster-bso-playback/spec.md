# Spec Delta

## MODIFIED Requirements

### Requirement: Inici aleatori de la cançó
Cada ronda Hitster BSO o Hitster musical SHALL iniciar la pista des d’un punt aleatori vàlid, mantenint prou durada per cobrir tota la finestra de resposta quan la pista ho permet.

#### Scenario: Pista més llarga que la ronda
- **WHEN** una pista Hitster dura més que els segons configurats de la ronda
- **THEN** la reproducció comença en un punt aleatori entre l’inici i el final que encara permet escoltar tota la ronda

#### Scenario: Pista curta
- **WHEN** una pista Hitster no permet reservar tota la finestra de resposta
- **THEN** la reproducció comença en un punt vàlid sense superar la durada de la pista

#### Scenario: Punt persistent
- **WHEN** una ronda BSO o musical es consulta des d’Admin, TV o player
- **THEN** la vista exposa el punt d’inici seleccionat de la ronda

### Requirement: Pausa al final del temps
Quan expira el deadline d’una ronda Hitster BSO o Hitster musical, el sistema SHALL pausar la reproducció de Spotify abans de marcar la ronda com a disponible per validar.

#### Scenario: Deadline assolit
- **WHEN** una petició o procés de sincronització detecta que el temps ha acabat en una partida Hitster
- **THEN** Spotify rep una ordre de pausa i la ronda passa a estat revelat o equivalent sense continuar sonant

#### Scenario: Pausa idempotent
- **WHEN** diversos clients consulten una ronda Hitster després del deadline
- **THEN** la pausa només s’executa una vegada per ronda i les consultes posteriors no reinicien la reproducció

#### Scenario: Error en pausar
- **WHEN** Spotify no està disponible quan arriba el deadline
- **THEN** la ronda continua passant a revelada, es conserva un avís de playback i la validació no queda bloquejada

### Requirement: Aïllament per tipus de joc
El punt d’inici aleatori i la pausa automàtica al deadline SHALL aplicar-se només a Hitster BSO i Hitster musical.

#### Scenario: Altres jocs
- **WHEN** una partida Bingo, Karaoke o Descobriment reprodueix una cançó
- **THEN** conserva el seu comportament de playback actual

#### Scenario: Hitster musical
- **WHEN** una partida Hitster musical inicia i tanca una ronda
- **THEN** utilitza l’offset aleatori i la pausa automàtica sense alterar els altres jocs
