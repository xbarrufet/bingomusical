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
