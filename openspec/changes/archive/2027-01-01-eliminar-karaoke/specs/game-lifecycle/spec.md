# Spec Delta

## ADDED Requirements

### Requirement: El tipus karaoke ja no existeix
El catàleg de jocs NO SHALL incloure el tipus `karaoke`, i la creació d'una partida d'aquest tipus SHALL ser rebutjada com a tipus desconegut.

#### Scenario: Crear una partida karaoke
- **WHEN** es crea una partida amb `gameType: 'karaoke'`
- **THEN** respon 400 indicant que el tipus de joc no és vàlid i no es crea cap partida

#### Scenario: Catàleg públic
- **WHEN** el client consulta el catàleg de jocs
- **THEN** no hi apareix cap entrada `karaoke`, ni amb la marca d'oculta

## REMOVED Requirements

### Requirement: El tipus karaoke al catàleg i a la creació
**Reason**: S'elimina Karaoke sencer; el requisit nou «El tipus karaoke ja no existeix» en fixa el rebuig.
**Migration**: Cap.

### Requirement: Vistes segons l'audiència en Karaoke
**Reason**: S'elimina Karaoke sencer, amb la cua que aquestes vistes exposaven.
**Migration**: La vista pública de la partida deixa de portar el camp `karaoke`.
