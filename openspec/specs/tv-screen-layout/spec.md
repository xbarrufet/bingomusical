# tv-screen-layout Specification

## Purpose

Defineix la distribució de la pantalla de TV: QR i jugadors a la dreta, i a l'esquerra la casella de la cançó (25%) i la lletra (75%).

## Requirements

### Requirement: Columna dreta amb QR i jugadors
La pantalla de TV SHALL mostrar a la columna dreta el QR d'accés i, a sota seu, la llista de jugadors.

#### Scenario: QR i jugadors
- **WHEN** es mostra la pantalla de TV d'una sala
- **THEN** el QR apareix a la part superior de la columna dreta i la llista de jugadors a sota

#### Scenario: Molts jugadors
- **WHEN** hi ha més jugadors dels que caben a l'espai disponible
- **THEN** la llista fa scroll dins la seva zona sense desplaçar el QR ni la columna esquerra

### Requirement: Columna esquerra en franges 25% / 75%
La columna esquerra SHALL dividir-se en una franja superior del 25% de l'alçada de la pantalla per a la casella de la cançó i una franja inferior del 75% reservada a la lletra.

#### Scenario: Proporcions
- **WHEN** es mostra la pantalla de TV en estat de joc
- **THEN** la casella de la cançó fa el 25% de l'alçada i la zona de lletra el 75%

#### Scenario: Alçada estable
- **WHEN** la casella passa d'"Endevina-la!" a revelada o a l'inrevés
- **THEN** les alçades de les dues franges no canvien

### Requirement: Casella de cançó sense revelar
Mentre la cançó no està revelada, la casella SHALL mostrar el missatge "Endevina-la!" dins la franja del 25%.

#### Scenario: Cançó en joc
- **WHEN** hi ha una cançó en joc sense revelar
- **THEN** la casella mostra "Endevina-la!" amb la mateixa alçada que quan està revelada

### Requirement: Casella de cançó revelada
Quan la cançó es revela, la casella SHALL mostrar la imatge a l'esquerra amb tota l'alçada de la franja i, a la dreta, apilats en vertical, el títol, el cantant i l'any, amb el títol en la font més gran.

#### Scenario: Cançó revelada amb imatge
- **WHEN** l'organitzador revela la cançó
- **THEN** la imatge ocupa tota l'alçada de la casella i a la seva dreta es veuen, de dalt a baix, títol (font més gran), cantant i any

#### Scenario: Cançó sense imatge
- **WHEN** la cançó revelada no té imatge
- **THEN** títol, cantant i any ocupen l'amplada de la casella sense deixar un buit

#### Scenario: Títol llarg
- **WHEN** el títol no cap en l'espai
- **THEN** es redueix o s'abreuja dins la casella sense que aquesta creixi

### Requirement: Lletra a la franja del 75%
La lletra SHALL mostrar-se dins la franja del 75%, amb el vers actiu destacat, sense desbordar-la.

#### Scenario: Lletra visible
- **WHEN** la lletra és visible segons el mode de la partida
- **THEN** es mostra a la franja del 75%, centrada i amb text gran

#### Scenario: Lletra no disponible
- **WHEN** la lletra no es mostra (mode desactivat, abans de revelar o cançó sense lletra)
- **THEN** la franja del 75% roman reservada, sense mostrar errors, i la casella de la cançó manté el 25%

#### Scenario: Lletra llarga
- **WHEN** la lletra és més llarga que la franja
- **THEN** no desborda; es mostra la part rellevant al voltant del vers actiu

### Requirement: Compte enrere de la cançó
Quan la partida té temps per cançó, la casella de la cançó SHALL mostrar el compte enrere de la ronda actual dins la franja del 25%, sense alterar-ne l'alçada. El compte enrere és informatiu: en arribar a zero no canvia l'estat de la partida.

#### Scenario: Ronda amb temps
- **WHEN** hi ha una cançó en joc i la partida té temps per cançó
- **THEN** la casella mostra els segons que queden fins a la fi del temps de la ronda

#### Scenario: Temps esgotat
- **WHEN** el compte enrere arriba a zero
- **THEN** es mostra 0 i la partida, la reproducció i la revelació no canvien

#### Scenario: Partida sense temps
- **WHEN** la partida no té temps per cançó
- **THEN** la casella no mostra cap compte enrere

#### Scenario: Cançó en pausa
- **WHEN** l'organitzador posa la partida en pausa
- **THEN** el compte enrere s'atura i continua en reprendre-la
