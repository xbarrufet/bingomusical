# Spec Delta

## MODIFIED Requirements

### Requirement: Colors saturats del taulell
Les caselles de colors SHALL utilitzar tons suaus i prou contrastats per distingir verd, rosa, morat, groc i blau en un mòbil, mantenint clar l’estat marcat.

#### Scenario: Taulell sense marcar
- **WHEN** es mostra el taulell inicial
- **THEN** cada color és clarament diferenciat dels altres i no depèn només del text

#### Scenario: Casella marcada
- **WHEN** el jugador marca una casella
- **THEN** la casella conserva la seva identitat de color i mostra un estat marcat clar

### Requirement: Taulell al principi de la pantalla del jugador
La pantalla del jugador SHALL mostrar una graella 5×5 com a primer element principal, amb les 25 caselles visibles i sense desbordament horitzontal. La pregunta i el seu badge de color SHALL aparèixer junts immediatament després del taulell.

#### Scenario: Entrada a la partida
- **WHEN** el jugador obre la pantalla Hitster BSO
- **THEN** veu la graella al principi, sense un títol de marca ocupant l’espai superior, i la pregunta queda agrupada amb el badge de color sota la graella

#### Scenario: Mòbil estret
- **WHEN** la pantalla té una amplada de mòbil
- **THEN** la graella s’ajusta a l’amplada disponible, manté les 25 caselles de la mateixa mida i permet desplaçament vertical si cal
