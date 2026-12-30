# hitster-bso-responsive-player Specification

## Purpose
Fa que la pantalla del jugador Hitster BSO prioritzi el taulell i que les pantalles d’administració i TV presentin l’estat de resposta de forma compacta i llegible.

## Requirements

### Requirement: Taulell al principi de la pantalla del jugador
La pantalla del jugador SHALL eliminar el text de benvinguda extens i SHALL mostrar el taulell com el primer element principal de joc, sense desbordament horitzontal.

#### Scenario: Entrada a la partida
- **WHEN** el jugador obre la pantalla Hitster BSO
- **THEN** veu directament la pregunta, el compte enrere i el taulell, sense el bloc «Hola...» ocupant l’espai superior

#### Scenario: Mòbil estret
- **WHEN** la pantalla té una amplada de mòbil
- **THEN** el taulell s’ajusta a l’amplada disponible i les 25 caselles continuen sent visibles amb scroll vertical si cal

### Requirement: Compte enrere sobre el taulell
El compte enrere de la ronda SHALL aparèixer sobreposat al taulell o en contacte visual directe amb la seva part superior.

#### Scenario: Ronda activa
- **WHEN** la cançó està sonant i encara es poden enviar respostes
- **THEN** el jugador veu els segons restants sobre el taulell

#### Scenario: Temps acabat
- **WHEN** expira el compte enrere
- **THEN** el compte enrere mostra que el temps ha acabat i el control d’enviament queda bloquejat

### Requirement: Colors saturats del taulell
Les caselles de colors SHALL utilitzar colors saturats i prou contrastats per distingir verd, rosa, morat, groc i blau en un mòbil.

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
