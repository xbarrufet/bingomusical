# Spec Delta

## MODIFIED Requirements

### Requirement: Colors saturats i diferenciables
La interfície SHALL mostrar els cinc colors amb tons suaus i diferenciables en una pantalla mòbil, amb separació visible entre caselles i mantenint la identitat de color quan una casella està marcada.

#### Scenario: Taulell sense marcar
- **WHEN** el jugador obre el taulell
- **THEN** verd, rosa, morat, groc i blau són visualment diferenciables, amb les 25 caselles de la mateixa mida i separades entre si

#### Scenario: Casella marcada
- **WHEN** el jugador marca una casella
- **THEN** la casella conserva el seu color i mostra un indicador d’estat marcat clar

### Requirement: Controls de resposta a ample complet
La zona de resposta del jugador SHALL presentar un control responsive adequat al tipus de pregunta i SHALL incloure un botó d’enviament a ample complet.

#### Scenario: Pregunta verda o rosa
- **WHEN** la pregunta correspon a un color verd o rosa
- **THEN** el jugador veu les opcions de categoria del color verd o les opcions «Sí» i «No» del color rosa en controls grans; en rosa, «Sí» correspon a abans de 2000 i «No» a partir de 2000

#### Scenario: Pregunta morada
- **WHEN** la pregunta demana una dècada
- **THEN** el jugador veu un desplegable a ample complet amb les dècades des dels anys 30 fins als anys 2020, limitada aquesta darrera a l’any actual

#### Scenario: Pregunta groga o blava
- **WHEN** la pregunta demana un títol o un any
- **THEN** el jugador veu un camp de text a ample complet adaptat al tipus de dada

#### Scenario: Enviar resposta
- **WHEN** el jugador ha seleccionat o escrit una resposta vàlida
- **THEN** el botó d’enviament ocupa tot l’ample de la zona de resposta i envia la resposta una sola vegada
