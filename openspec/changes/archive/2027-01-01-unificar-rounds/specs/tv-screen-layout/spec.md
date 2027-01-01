# Spec Delta

## ADDED Requirements

### Requirement: Compte enrere de la cançó
Quan la partida té temps per cançó, la casella de la cançó SHALL mostrar el compte enrere de la ronda actual dins la franja del 25%, sense alterar-ne l'alçada. El compte enrere és informatiu: en arribar a zero no canvia l'estat de la partida.

#### Scenario: Ronda amb temps
- **WHEN** hi ha una cançó en joc i la partida té temps per cançó
- **THEN** la casella mostra els segons que queden fins a la fi del temps de la ronda

#### Scenario: Temps esgotat
- **WHEN** el compte enrere arriba a zero
- **THEN** es mostra 0 i la partida, la reproducció i la revelació no canvien

#### Scenario: Partida sense temps
- **WHEN** la partida no té temps per cançó
- **THEN** la casella no mostra cap compte enrere

#### Scenario: Cançó en pausa
- **WHEN** l'organitzador posa la partida en pausa
- **THEN** el compte enrere s'atura i continua en reprendre-la
