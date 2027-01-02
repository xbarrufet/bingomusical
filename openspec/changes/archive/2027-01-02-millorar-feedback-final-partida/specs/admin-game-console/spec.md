# Spec Delta

## ADDED Requirements

### Requirement: Resum final de classificació a l'administració
Quan una partida finalitza, la pantalla de control SHALL mostrar-ne la classificació final sense requerir que l'organitzador torni a la pantalla d'inici.

#### Scenario: Finalització de Bingo o Descobriment
- **WHEN** s'acaba una partida Bingo o Descobriment
- **THEN** l'administració mostra els jugadors ordenats per caselles plenes, o només la llista de jugadors a Descobriment

#### Scenario: Finalització de Hitster
- **WHEN** s'acaba una partida Hitster
- **THEN** l'administració mostra els jugadors ordenats pel total d'encerts

#### Scenario: Finalització de Carrera
- **WHEN** s'acaba una partida Carrera
- **THEN** l'administració mostra els jugadors ordenats per puntuació descendent

### Requirement: Finalització manual de Carrera
El control d'administració de Carrera SHALL oferir l'acció «Finalitzar partida» amb confirmació mentre la partida és en joc.

#### Scenario: Confirmar finalització de Carrera
- **WHEN** l'organitzador confirma «Finalitzar partida» a Carrera
- **THEN** la partida passa a `finished` i l'administració mostra la classificació final

#### Scenario: Cancel·lar finalització de Carrera
- **WHEN** l'organitzador cancel·la la confirmació
- **THEN** la partida Carrera continua sense canvis
