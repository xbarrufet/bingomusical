# Spec Delta

## Purpose

El joc Carrera permet que els jugadors identifiquin cançons en cursa des dels seus mòbils, amb l’administrador validant les respostes i mantenint la puntuació de la partida.

## ADDED Requirements

### Requirement: Els polsadors obtenen torn en ordre
Durant una cançó activa, Carrera SHALL pausar la cançó quan arriba el primer polsador i SHALL conservar en ordre tots els polsadors posteriors mentre s’adjudiquen respostes. La decisió sobre l’ordre SHALL ser única per a tots els dispositius.

#### Scenario: Primer jugador prem el botó
- **WHEN** la cançó sona i un jugador prem el botó de resposta
- **THEN** la cançó es pausa, aquell jugador obté el torn i les pantalles mostren l’estat actualitzat sense recarregar

#### Scenario: Polsadors simultanis
- **WHEN** dos o més jugadors premen el botó gairebé alhora
- **THEN** només un jugador obté el torn i tots els dispositius veuen el mateix resultat

#### Scenario: Un altre jugador prem durant l’adjudicació
- **WHEN** un altre jugador prem mentre la cançó està pausada i l’administrador adjudica una resposta
- **THEN** queda a la cua després dels polsadors acceptats anteriorment i no substitueix el jugador que té el torn

#### Scenario: Mateix jugador prem més d’un cop
- **WHEN** un jugador que ja és a la cua o ja ha contestat prem de nou durant la mateixa cançó
- **THEN** no s’afegeix una segona resposta seva a la cua

### Requirement: L’administrador adjudica la resposta
L’administrador SHALL poder marcar la resposta del jugador amb el torn com a correcta o incorrecta.

#### Scenario: Resposta correcta
- **WHEN** l’administrador marca la resposta com a correcta
- **THEN** el jugador suma els punts corresponents a l’ordre de resposta i la reproducció es reprèn; l’administrador pot iniciar manualment una cançó nova

#### Scenario: Resposta incorrecta
- **WHEN** l’administrador marca la resposta com a incorrecta
- **THEN** aquell jugador queda fora de la cançó actual i, si hi ha respostes pendents, el següent jugador rep el torn amb la cançó pausada

#### Scenario: Cua buida després d’una errada
- **WHEN** l’administrador marca una resposta com a incorrecta i no hi ha cap resposta pendent
- **THEN** la reproducció es reprèn i els jugadors encara elegibles poden tornar a prémer

#### Scenario: Jugador exclòs torna a prémer
- **WHEN** un jugador ja marcat incorrecte prem de nou durant la mateixa cançó
- **THEN** la seva petició és rebutjada i no li dona el torn

#### Scenario: Resposta correcta amb respostes pendents
- **WHEN** l’administrador marca una resposta com a correcta mentre hi ha altres jugadors a la cua
- **THEN** el jugador suma els punts corresponents, la ronda es tanca i la següent cançó queda pendent de l’inici manual de l’administrador

### Requirement: Els punts depenen de l’ordre de les respostes
Carrera SHALL donar 10 punts per una resposta correcta si no hi ha hagut errors abans en la cançó, restant 3 punts per cada resposta incorrecta anterior fins a un mínim d’1 punt. Només una resposta correcta SHALL sumar punts.

#### Scenario: Primera resposta correcta
- **WHEN** el primer jugador de la cua és correcte
- **THEN** suma 10 punts

#### Scenario: Segona resposta correcta després d’un error
- **WHEN** un jugador és correcte després d’un error anterior en la cançó
- **THEN** suma 7 punts

#### Scenario: Tercera resposta correcta després de dos errors
- **WHEN** un jugador és correcte després de dos errors anteriors en la cançó
- **THEN** suma 4 punts

#### Scenario: Quart intent correcte i intents posteriors
- **WHEN** un jugador és correcte després de tres o més errors anteriors en la cançó
- **THEN** suma 1 punt


### Requirement: L’estat del joc s’actualitza en directe
Els canvis de cançó, torn, adjudicació, puntuació i estat de reproducció SHALL arribar a les pantalles connectades sense recarregar-les.

#### Scenario: Canvi d’estat durant la partida
- **WHEN** una acció vàlida canvia l’estat de Carrera
- **THEN** les pantalles connectades mostren el nou estat

#### Scenario: Dispositiu es reconnecta
- **WHEN** un dispositiu recupera la connexió després d’haver-se desconnectat
- **THEN** recupera l’estat actual de la partida abans de permetre una nova acció
