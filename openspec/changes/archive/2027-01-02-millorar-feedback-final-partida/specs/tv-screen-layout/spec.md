# Spec Delta

## ADDED Requirements

### Requirement: Pantalla final comuna de SmartTV
Quan una partida finalitza, la SmartTV SHALL substituir la vista de joc per una pantalla final comuna a tots els jocs, amb el missatge de finalització, els guanyadors quan n'hi hagi, la classificació a la zona dreta i un botó gran «Nova partida» a la zona inferior esquerra.

#### Scenario: Partida amb guanyador
- **WHEN** finalitza un joc amb puntuació i un jugador queda primer
- **THEN** la zona esquerra mostra «Partida finalitzada» i el nom del guanyador, i la zona dreta mostra la classificació

#### Scenario: Partida amb empat
- **WHEN** finalitza un joc amb puntuació i diversos jugadors empaten al primer lloc
- **THEN** la zona esquerra mostra tots els guanyadors empatats i la zona dreta mostra la classificació

#### Scenario: Descobriment
- **WHEN** finalitza una partida Descobriment
- **THEN** la TV mostra «Partida finalitzada», la llista de jugadors i el botó «Nova partida», sense destacar un guanyador

#### Scenario: Classificació Carrera
- **WHEN** finalitza una partida Carrera
- **THEN** la zona dreta mostra els jugadors ordenats per puntuació descendent

### Requirement: Confeti de finalització
La pantalla final de SmartTV SHALL llançar confeti per tota la pantalla quan es detecta per primera vegada que la partida ha finalitzat.

#### Scenario: Primera visualització del final
- **WHEN** la SmartTV rep l'estat `finished`
- **THEN** es mostra una animació de confeti a tota pantalla

#### Scenario: Refrescos de la partida finalitzada
- **WHEN** la SmartTV torna a rebre l'estat `finished` mentre la pantalla final és visible
- **THEN** conserva la pantalla final sense reiniciar repetidament l'animació de confeti
