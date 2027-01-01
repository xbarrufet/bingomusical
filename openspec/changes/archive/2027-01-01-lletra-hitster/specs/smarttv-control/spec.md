## ADDED Requirements

### Requirement: Control de swap a Hitster BSO
Quan la ronda de Hitster BSO està revelada, la barra de controls de la TV vinculada SHALL oferir un control de swap entre el panell d'informació i el de lletra, activable amb el comandament i inactiu si la cançó no té lletra. El swap és un canvi de vista local de la TV i NO SHALL enviar cap acció al servidor ni ampliar les accions permeses del token.

#### Scenario: Swap amb el comandament
- **WHEN** l'usuari prem OK sobre el control de swap a la barra de la TV vinculada
- **THEN** la franja inferior alterna entre informació i lletra sense cap petició d'acció al servidor

#### Scenario: Sense revelar
- **WHEN** la ronda de Hitster BSO no està revelada
- **THEN** la barra no mostra el control de swap

#### Scenario: Cançó sense lletra
- **WHEN** la ronda de Hitster BSO està revelada i la cançó no té lletra
- **THEN** la barra mostra el control de swap inactiu

#### Scenario: Altres jocs
- **WHEN** la partida és de Hitster Hits, Bingo o Descobriment
- **THEN** la barra no mostra el control de swap
