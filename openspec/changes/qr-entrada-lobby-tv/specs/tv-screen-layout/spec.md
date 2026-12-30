# Spec Delta

## ADDED Requirements

### Requirement: QR d’entrada al lobby de Hitster
Les pantalles públiques de Hitster, tant la TV vinculada com la finestra emergent oberta per l’organitzador, SHALL mostrar durant el lobby un QR que obri `/player?room=<codi>` i SHALL retirar-lo quan la partida comenci.

#### Scenario: QR visible abans de començar
- **WHEN** una pantalla Hitster mostra una partida amb estat `lobby`
- **THEN** mostra el QR de la sala, el codi o enllaç alternatiu i una indicació per escanejar-lo des del mòbil

#### Scenario: Enllaç del QR
- **WHEN** un jugador escaneja el QR del lobby
- **THEN** s’obre `/player?room=<codi>` amb el codi de la sala ja informat

#### Scenario: QR retirat en començar
- **WHEN** la partida passa de `lobby` a `playing`
- **THEN** la TV i la finestra emergent deixen de mostrar el QR, el codi i la indicació d’entrada

#### Scenario: Actualització de la pantalla
- **WHEN** una pantalla oberta rep l’estat nou de la partida després d’iniciar-la
- **THEN** actualitza la mateixa vista sense recarregar i elimina l’àrea d’entrada del lobby

#### Scenario: Entrada directa després de començar
- **WHEN** un jugador ja disposa de l’enllaç directe i l’obre mentre la partida està en joc
- **THEN** es conserva el flux d’entrada tardana existent encara que el QR ja no sigui visible a la pantalla
