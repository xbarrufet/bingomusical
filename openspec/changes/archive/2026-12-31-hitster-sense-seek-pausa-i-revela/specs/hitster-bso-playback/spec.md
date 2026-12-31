## REMOVED Requirements

### Requirement: Inici aleatori de la cançó
**Reason**: Començar la pista pel mig (seek) provoca errors a Spotify.
**Migration**: Cada ronda comença sempre al principi de la pista; s'elimina `startOffsetMs` de la vista.

## ADDED Requirements

### Requirement: Reproducció sempre des de l'inici
Cada ronda Hitster SHALL reproduir la pista des del principi, sense cap punt d'inici aleatori ni seek.

#### Scenario: Inici de ronda
- **WHEN** s'inicia una ronda Hitster
- **THEN** Spotify rep l'ordre de reproduir la pista sense posició d'inici (des del segon 0)

#### Scenario: Vista de la ronda
- **WHEN** Admin, TV o player consulten la ronda
- **THEN** la vista no exposa cap punt d'inici

### Requirement: Reprendre la reproducció
L'administrador (i la TV vinculada) SHALL poder reprendre la cançó després de la pausa del deadline, que continua des del punt on s'havia pausat, sense tornar-se a pausar pel mateix deadline.

#### Scenario: Reprendre després del deadline
- **WHEN** l'administrador prem reprèn amb la ronda `answering` pausada pel deadline
- **THEN** Spotify continua la cançó des del punt de pausa i la ronda segueix `answering`

## MODIFIED Requirements

### Requirement: Pausa al final del temps
Quan expira el deadline d'una ronda Hitster, el sistema SHALL pausar la reproducció de Spotify una sola vegada sense tancar ni revelar la ronda, que continua en estat `answering`.

#### Scenario: Deadline assolit
- **WHEN** una petició o procés de sincronització detecta que el temps ha acabat
- **THEN** Spotify rep una ordre de pausa i la ronda continua `answering`, sense solució revelada

#### Scenario: Pausa idempotent
- **WHEN** diversos clients consulten la ronda després del deadline
- **THEN** la pausa només s'executa una vegada per ronda i les consultes posteriors no reinicien la reproducció

#### Scenario: Error en pausar
- **WHEN** Spotify no està disponible quan arriba el deadline
- **THEN** es conserva un avís de playback i la ronda continua oberta

### Requirement: Aïllament per tipus de joc
La reproducció des de l'inici i la pausa al deadline SHALL aplicar-se només a Hitster.

#### Scenario: Altres jocs
- **WHEN** una partida Bingo, Karaoke o Descobriment reprodueix una cançó
- **THEN** conserva el seu comportament de playback actual
