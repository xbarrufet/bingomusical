# hitster-bso-grid Specification

## Purpose
Defineix el taulell visual i funcional de Hitster BSO Basic perquè mantingui cinc colors diferenciables, cinc caselles de cada color i una distribució aleatòria en tota la graella.

## Requirements

### Requirement: Recompte exacte de colors
Cada taulell nou de Hitster BSO SHALL tenir 25 caselles, amb exactament cinc caselles verdes, cinc roses, cinc morades, cinc grogues i cinc blaves.

#### Scenario: Crear un taulell
- **WHEN** s’assigna un taulell a un jugador d’una partida Hitster BSO
- **THEN** el recompte de cada un dels cinc colors és exactament cinc

#### Scenario: Reconnectar un jugador
- **WHEN** un jugador torna a una partida amb un taulell ja assignat
- **THEN** conserva les mateixes 25 caselles i el mateix recompte de colors

### Requirement: Distribució aleatòria global
Les 25 caselles SHALL distribuir-se aleatòriament per totes les posicions del taulell i SHALL no exigir cap patró de colors per fila o columna.

#### Scenario: Files amb repeticions
- **WHEN** es genera un taulell
- **THEN** una fila pot contenir colors repetits o no contenir algun dels cinc colors

#### Scenario: Variació entre taulells
- **WHEN** es generen dos taulells nous
- **THEN** el sistema pot assignar ordres de colors diferents mantenint els cinc grups de cinc

### Requirement: Colors saturats i diferenciables
La interfície SHALL mostrar els cinc colors amb tons suaus i diferenciables en una pantalla mòbil, amb separació visible entre caselles i mantenint la identitat de color quan una casella està marcada.

#### Scenario: Taulell sense marcar
- **WHEN** el jugador obre el taulell
- **THEN** verd, rosa, morat, groc i blau són visualment diferenciables, amb les 25 caselles de la mateixa mida i separades entre si, sense dependre del text

#### Scenario: Casella marcada
- **WHEN** el jugador marca una casella
- **THEN** la casella conserva el seu color i mostra un indicador d’estat marcat clar

### Requirement: Compatibilitat amb preguntes
El sistema SHALL continuar permetent preguntes i respostes dels cinc colors actuals, sense cap regla de marcatge per color: el marcatge és lliure.

#### Scenario: Pregunta de qualsevol color
- **WHEN** una ronda selecciona qualsevol dels cinc colors
- **THEN** la pregunta, la resposta i les caselles compatibles corresponen al mateix color

### Requirement: Controls de resposta a ample complet
La zona de resposta del jugador SHALL presentar un control responsive adequat al tipus de pregunta i SHALL incloure un botó d’enviament a ample complet.

#### Scenario: Pregunta verda o rosa
- **WHEN** la pregunta correspon a un color verd o rosa
- **THEN** el jugador veu les opcions de categoria del color verd o les opcions «Sí» i «No» del color rosa en controls grans; en rosa, «Sí» correspon a abans de 2000 i «No» a partir de 2000

#### Scenario: Pregunta morada
- **WHEN** la pregunta demana una dècada
- **THEN** el jugador veu un desplegable a ample complet amb les dècades des dels anys 30 fins als anys 2020, limitada aquesta darrera a l’any actual

#### Scenario: Pregunta groga o blava
- **WHEN** la pregunta demana títol o any
- **THEN** el jugador veu un camp de text a ample complet adaptat al tipus de dada

#### Scenario: Enviar resposta
- **WHEN** el jugador ha seleccionat o escrit una resposta vàlida
- **THEN** el botó d’enviament ocupa tot l’ample de la zona de resposta i envia la resposta una sola vegada
