# Spec Delta

## ADDED Requirements

### Requirement: Posició i durada de la reproducció
El sistema SHALL poder consultar a Spotify la posició actual (`progress_ms`) de la reproducció de l'organitzador i SHALL conèixer la durada de cada pista (`duration_ms`) per identificar-la correctament.

#### Scenario: Lectura de la posició
- **WHEN** hi ha una reproducció activa
- **THEN** el sistema obté la posició en mil·lisegons i el moment de la lectura

#### Scenario: Cap reproducció activa
- **WHEN** Spotify no retorna cap reproducció
- **THEN** el sistema ho tracta com a posició desconeguda, sense error

#### Scenario: Durada de la pista
- **WHEN** es carrega una pista de Spotify
- **THEN** la seva durada queda disponible per cercar-ne la lletra
