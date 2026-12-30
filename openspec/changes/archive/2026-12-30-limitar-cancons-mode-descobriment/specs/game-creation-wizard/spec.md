# Spec Delta

## ADDED Requirements

### Requirement: Configuració del límit de Descobriment
Quan es tria Descobriment, el pas 1 SHALL mostrar una casella per limitar el nombre de cançons i un camp numèric associat. La casella SHALL estar marcada inicialment i el camp SHALL mostrar el màxim de boles configurat al servidor.

#### Scenario: Valors inicials
- **WHEN** l’organitzador selecciona Descobriment
- **THEN** veu la casella del límit marcada i el camp amb el màxim de boles configurat

#### Scenario: Límit activat
- **WHEN** la casella del límit està marcada
- **THEN** el camp numèric està habilitat i la partida es crea amb el valor introduït

#### Scenario: Límit desactivat
- **WHEN** l’organitzador desmarca la casella del límit
- **THEN** el camp numèric queda deshabilitat i la partida es crea sense límit de cançons

#### Scenario: Valor invàlid
- **WHEN** el límit està marcat i el camp és buit, no és un enter o és menor que 1
- **THEN** el wizard mostra un error al camp i impedeix crear la partida

#### Scenario: Tornar al pas de configuració
- **WHEN** l’organitzador avança al pas de playlist i torna al pas 1
- **THEN** es conserven l’estat de la casella i el valor del camp
