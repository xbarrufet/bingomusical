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

### Requirement: Franja inferior de Hitster Hits
A Hitster Hits, un cop la ronda està revelada i la cançó té lletra, la lletra SHALL ocupar tota la franja inferior de la TV en lloc de la informació de la solució. Sense lletra, la franja mostra la informació de la solució.

#### Scenario: Ronda revelada amb lletra
- **WHEN** es revela una ronda de Hitster Hits i la cançó té lletra
- **THEN** la franja inferior mostra la lletra, sense desbordar-la ni alterar les alçades

#### Scenario: Ronda sense revelar
- **WHEN** la ronda de Hitster Hits és `answering`
- **THEN** la franja inferior no mostra lletra

#### Scenario: Cançó sense lletra
- **WHEN** la ronda de Hitster Hits es revela i la cançó no té lletra
- **THEN** la franja inferior mostra la informació de la solució

### Requirement: Swap d'informació i lletra a Hitster BSO
A Hitster BSO, un cop la ronda està revelada, la franja inferior de la TV SHALL oferir un botó de swap que alterna el panell d'informació de la pel·lícula o sèrie amb el panell de lletra; el botó és inactiu si la cançó no té lletra. En revelar, es mostra el panell d'informació.

#### Scenario: Panell per defecte
- **WHEN** es revela una ronda de Hitster BSO amb lletra
- **THEN** la franja mostra la informació de la pel·lícula o sèrie i el botó de swap

#### Scenario: Swap a la lletra
- **WHEN** l'usuari prem el swap amb la informació visible
- **THEN** la franja mostra la lletra, amb el vers actiu il·luminat si té temps

#### Scenario: Swap a la informació
- **WHEN** l'usuari prem el swap amb la lletra visible
- **THEN** la franja torna a mostrar la informació

#### Scenario: Nova ronda
- **WHEN** comença una ronda nova
- **THEN** el panell torna a ser el d'informació

#### Scenario: Cançó sense lletra
- **WHEN** la ronda de Hitster BSO es revela i la cançó no té lletra
- **THEN** la franja mostra la informació i el botó de swap es veu inactiu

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
