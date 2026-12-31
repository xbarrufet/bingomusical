# hitster-bso-responsive-player Specification

## Purpose
Fa que la pantalla del jugador Hitster BSO prioritzi el taulell i que les pantalles d’administració i TV presentin l’estat de resposta de forma compacta i llegible.

## Requirements

### Requirement: Taulell al principi de la pantalla del jugador
La pantalla del jugador SHALL mostrar una graella 5×5 com a primer element principal, amb les 25 caselles visibles i sense desbordament horitzontal. La pregunta i el seu badge de color SHALL aparèixer junts immediatament després del taulell.

#### Scenario: Entrada a la partida
- **WHEN** el jugador obre la pantalla Hitster BSO
- **THEN** veu la graella al principi, sense un títol de marca ocupant l’espai superior, i la pregunta queda agrupada amb el badge de color sota la graella

#### Scenario: Mòbil estret
- **WHEN** la pantalla té una amplada de mòbil
- **THEN** la graella s’ajusta a l’amplada disponible, manté les 25 caselles de la mateixa mida i permet desplaçament vertical si cal

### Requirement: Compte enrere sobre el taulell
El compte enrere de la ronda SHALL aparèixer sobreposat al taulell o en contacte visual directe amb la seva part superior.

#### Scenario: Ronda activa
- **WHEN** la cançó està sonant i encara es poden enviar respostes
- **THEN** el jugador veu els segons restants sobre el taulell

#### Scenario: Temps acabat
- **WHEN** expira el compte enrere
- **THEN** el compte enrere mostra que el temps ha acabat i el control d’enviament queda bloquejat

### Requirement: Colors saturats del taulell
Les caselles de colors SHALL utilitzar tons suaus i prou contrastats per distingir verd, rosa, morat, groc i blau en un mòbil, mantenint clar l’estat marcat.

#### Scenario: Taulell sense marcar
- **WHEN** es mostra el taulell inicial
- **THEN** cada color és clarament diferenciat dels altres i no depèn només del text

#### Scenario: Casella marcada
- **WHEN** el jugador marca una casella
- **THEN** la casella conserva la seva identitat de color i mostra un estat marcat clar

### Requirement: Resum de respostes a TV
La pantalla TV SHALL mostrar l’estat de cada jugador, separar contestats i pendents, i permetre revisar qualsevol resposta des que acaba la música fins que s’avança a la pregunta següent.

#### Scenario: Abans del final
- **WHEN** la ronda està activa
- **THEN** la TV mostra qui ja ha contestat i qui està pendent, sense revelar la solució

#### Scenario: Després del final
- **WHEN** acaba el temps
- **THEN** la TV mostra cada jugador amb la seva resposta i una indicació OK o incorrecta segons la validació actual

#### Scenario: Resposta correcta
- **WHEN** una resposta queda validada com a correcta
- **THEN** la targeta corresponent del jugador es mostra en verd

#### Scenario: Validació interactiva a TV
- **WHEN** la TV està vinculada a la partida
- **THEN** cada resposta mostra els controls `Correcta` i `Incorrecta`, independentment de si el resultat actual és correcte, incorrecte o pendent

#### Scenario: Avanç del joc a TV
- **WHEN** la música ha acabat i el grup prem `Continua`
- **THEN** la revisió de la ronda es tanca i la TV inicia la següent pregunta; els controls de la ronda anterior deixen d’estar disponibles
