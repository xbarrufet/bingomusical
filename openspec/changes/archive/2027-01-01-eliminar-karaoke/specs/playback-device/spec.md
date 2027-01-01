# Spec Delta

## MODIFIED Requirements

### Requirement: La reproducció usa el dispositiu triat
Quan la partida té dispositiu triat, el sistema SHALL fer sonar, pausar i reprendre la música d'aquella partida (Bingo i Discovery) en aquest dispositiu. Sense dispositiu triat, el sistema SHALL mantenir el comportament de dispositiu actiu.

#### Scenario: Cançó nova amb dispositiu triat
- **WHEN** es treu una cançó i hi ha un dispositiu triat disponible
- **THEN** la cançó sona en aquest dispositiu encara que Spotify en tingui un altre d'actiu

#### Scenario: Pausa i represa
- **WHEN** l'organitzador pausa o reprèn amb un dispositiu triat disponible
- **THEN** l'ordre s'aplica a aquest dispositiu

#### Scenario: Sense dispositiu triat
- **WHEN** la partida no té dispositiu triat
- **THEN** sona al dispositiu actiu, o al primer no restringit si no n'hi ha cap d'actiu
