## ADDED Requirements

### Requirement: Reproducció de cançons des de la llista BSO
Cada fila de la llista de `/settings` SHALL tenir un botó Play que reprodueixi la cançó al dispositiu Spotify de l'organitzador i es converteixi en Pausa mentre sona. Només una cançó SHALL sonar alhora.

#### Scenario: Reproduir
- **WHEN** l'organitzador prem Play en una fila
- **THEN** la cançó sona i el botó d'aquella fila mostra Pausa

#### Scenario: Pausar
- **WHEN** prem Pausa en la fila que sona
- **THEN** la reproducció s'atura i el botó torna a Play

#### Scenario: Canvi de cançó
- **WHEN** prem Play en una altra fila mentre en sona una
- **THEN** sona la nova i només aquesta fila mostra Pausa

#### Scenario: No es pot reproduir
- **WHEN** Spotify no està connectat o no hi ha cap dispositiu disponible
- **THEN** la fila mostra l'avís corresponent, el botó torna a Play i la resta de la pantalla no es veu afectada
