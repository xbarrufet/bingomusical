# Spec Delta

## ADDED Requirements

### Requirement: Temps per cançó opcional
Quan el joc és Bingo o Descobriment, el pas 1 SHALL mostrar un camp opcional «Temps per cançó» en segons, buit per defecte. Si té valor, la partida es crea amb aquest temps per cançó; si és buit, es crea sense temps.

#### Scenario: Valor per defecte
- **WHEN** l'organitzador selecciona Bingo o Descobriment
- **THEN** el camp «Temps per cançó» apareix buit i es pot avançar sense omplir-lo

#### Scenario: Temps informat
- **WHEN** l'organitzador escriu 30 al camp i crea la sala
- **THEN** la partida es crea amb un temps de 30 segons per cançó

#### Scenario: Valor invàlid
- **WHEN** el camp no és buit i no és un enter entre 1 i 600
- **THEN** el wizard mostra un error al camp i impedeix avançar

#### Scenario: Tornar al pas de configuració
- **WHEN** l'organitzador avança al pas 2 i torna al pas 1
- **THEN** es conserva el valor del camp

#### Scenario: Altres jocs
- **WHEN** el joc és Hitster BSO
- **THEN** el camp no apareix i la durada continua sent la pròpia d'aquest joc
