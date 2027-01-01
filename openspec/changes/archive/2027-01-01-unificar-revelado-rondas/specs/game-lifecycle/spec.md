## ADDED Requirements

### Requirement: Estat de revelat únic per ronda
Cada ronda SHALL tenir un únic estat, igual per a tots els jocs, que és l'única font de veritat de si és revelada: una ronda és revelada quan el seu estat no és `answering`. El camp públic `revealed` de la partida SHALL indicar si la ronda actual és revelada, i cada element de `drawn` si la seva ho és.

#### Scenario: Ronda nova sense revelar
- **WHEN** s'inicia una ronda a qualsevol joc (excepte una ronda que el joc crea ja revelada)
- **THEN** la ronda és `answering` i `revealed` és fals a la vista pública

#### Scenario: Confirmar a Hitster
- **WHEN** l'organitzador confirma una ronda revelada de Hitster amb totes les respostes validades
- **THEN** l'estat de la ronda passa a `confirmed` i continua comptant com a revelada

#### Scenario: Revelar a Hitster
- **WHEN** la ronda de Hitster es revela, manualment o en acabar el temps de resposta
- **THEN** la ronda deixa d'estar en `answering`, el `status` de `hitster.round` és `revealed` (o `confirmed` un cop confirmada) i `revealed` és cert a la vista pública

#### Scenario: Partida desada amb el format antic
- **WHEN** es carrega una partida desada abans d'aquest canvi, amb rondes sense estat de revelat
- **THEN** cada ronda es carrega com a `revealed` si ho estava (pel camp `revealed` de la ronda, per l'estat de la ronda de Hitster o, a l'última ronda, pel `revealed` de la partida) i com a `answering` si no, i la partida continua funcionant

## MODIFIED Requirements

### Requirement: Pausa, represa i revelació
L’organitzador SHALL poder pausar i represa la reproducció i revelar l’última cançó extreta.

#### Scenario: Pausa i represa
- **WHEN** crida `pause` o `resume`
- **THEN** s’aplica l’ordre a Spotify i `paused` s’actualitza

#### Scenario: Revelar sense cançons
- **WHEN** no hi ha cap cançó extreta
- **THEN** respon 400

#### Scenario: Revelar
- **WHEN** hi ha almenys una cançó extreta
- **THEN** la ronda actual passa a `revealed` i el camp públic `revealed` passa a cert
