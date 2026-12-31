## ADDED Requirements

### Requirement: Reproducció de cançons des de la llista de Hits
Cada fila de la llista de `/settings/music` SHALL tenir un botó Play que reprodueixi la cançó al dispositiu Spotify de l'organitzador i es converteixi en Pausa mentre sona. Només una cançó SHALL sonar alhora.

#### Scenario: Reproduir i pausar
- **WHEN** l'organitzador prem Play en una fila i després Pausa
- **THEN** la cançó sona i s'atura, i el botó alterna entre els dos estats

#### Scenario: Canvi de cançó
- **WHEN** prem Play en una altra fila mentre en sona una
- **THEN** sona la nova i només aquesta fila mostra Pausa

#### Scenario: No es pot reproduir
- **WHEN** Spotify no està connectat o no hi ha cap dispositiu disponible
- **THEN** la fila mostra l'avís corresponent i el botó torna a Play

#### Scenario: Fila en edició
- **WHEN** una fila és en mode edició
- **THEN** la reproducció no s'interromp ni es perd l'estat dels botons de la resta de files
