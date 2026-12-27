## ADDED Requirements

### Requirement: Inici de partida condicionat als jugadors connectats
La pantalla de preparació SHALL mostrar al botó d'inici el nombre de jugadors connectats, i SHALL mantenir el botó desactivat mentre no hi hagi com a mínim un jugador connectat.

#### Scenario: Cap jugador connectat
- **WHEN** no hi ha cap jugador connectat
- **THEN** el botó d'inici està desactivat i es mostra un missatge indicant que cal almenys un jugador

#### Scenario: Almenys un jugador
- **WHEN** hi ha un o més jugadors connectats
- **THEN** el botó d'inici està actiu i mostra el nombre de jugadors connectats

#### Scenario: Actualització en directe
- **WHEN** un jugador es connecta o es desconnecta mentre la pantalla és oberta
- **THEN** el recompte i l'estat del botó s'actualitzen sense recarregar

#### Scenario: Jugadors no connectats
- **WHEN** hi ha jugadors a la llista però cap és connectat
- **THEN** el recompte és 0 i el botó continua desactivat

#### Scenario: Protecció al servidor
- **WHEN** es fa `start` sense cap jugador connectat
- **THEN** el servidor respon 400 "Encara no hi ha cap jugador connectat"
