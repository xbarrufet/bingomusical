# Spec Delta

## MODIFIED Requirements

### Requirement: Control de la reproducció
El sistema SHALL reproduir, pausar i represa la música al dispositiu de Spotify de l’organitzador: el triat a la partida quan n’hi ha i està disponible, i si no, l’actiu.

#### Scenario: Cap dispositiu disponible
- **WHEN** Spotify no retorna cap dispositiu no restringit
- **THEN** el sistema falla demanant obrir Spotify en un dispositiu actiu

#### Scenario: Dispositiu triat a la partida
- **WHEN** la partida té un dispositiu triat disponible
- **THEN** la reproducció, la pausa i la represa s’apliquen a aquest dispositiu en lloc de l’actiu
