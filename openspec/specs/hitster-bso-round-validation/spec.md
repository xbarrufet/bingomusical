# hitster-bso-round-validation Specification

## Purpose
Permet a l’administrador revisar i corregir les respostes d’una ronda Hitster BSO des que acaba la música fins que avança a la pregunta següent.

## Requirements

### Requirement: Estat de validació per resposta
Cada resposta SHALL conservar el resultat automàtic i el resultat de validació actual, que pot ser pendent, correcta o incorrecta.

#### Scenario: Resposta automàtica
- **WHEN** una resposta es pot corregir automàticament
- **THEN** apareix amb el resultat automàtic correcte o incorrecte per defecte

#### Scenario: Resposta de text pendent
- **WHEN** acaba el temps i hi ha una resposta de títol
- **THEN** apareix com a pendent de validació administrativa

### Requirement: Revisió administrativa de respostes
Quan acaba la música, administració i TV vinculada SHALL mostrar els controls `Correcta` i `Incorrecta` per a totes les respostes i SHALL permetre canviar-ne el resultat fins que s’avanci a la pregunta següent.

#### Scenario: Canviar una resposta automàtica
- **WHEN** l’administrador o la TV prem `Incorrecta` sobre una resposta automàticament correcta, o `Correcta` sobre una resposta automàticament incorrecta
- **THEN** la resposta adopta el nou resultat de validació

#### Scenario: Validar una resposta de text
- **WHEN** l’administrador o la TV prem `Correcta` o `Incorrecta` sobre una resposta de text pendent
- **THEN** la resposta deixa l’estat pendent i adopta el resultat premut

#### Scenario: Feedback visual
- **WHEN** una resposta està validada com a correcta
- **THEN** la targeta de resposta del jugador es mostra en verd tant a administració com a TV

#### Scenario: Validació des de TV
- **WHEN** una TV vinculada prem `Correcta` o `Incorrecta` sobre qualsevol resposta després que acabi la música
- **THEN** el resultat validat s’actualitza per a Admin, TV i jugador

### Requirement: Estat de respostes a administració i TV
Administració i TV SHALL diferenciar els jugadors que ja han contestat dels que encara estan pendents mentre la ronda està activa.

#### Scenario: Ronda activa
- **WHEN** només alguns jugadors han enviat una resposta
- **THEN** les dues pantalles mostren els enviats i els pendents en grups diferenciats

#### Scenario: Ronda sense respostes
- **WHEN** encara no ha contestat cap jugador
- **THEN** tots els jugadors connectats apareixen com a pendents

### Requirement: Finalització de la revisió i avanç de ronda
La revisió SHALL romandre editable fins que l’administrador o la TV prem `Continua`; aquesta acció SHALL tancar la revisió actual i iniciar la pregunta següent.

#### Scenario: Resposta pendent durant la revisió
- **WHEN** acaba la música i una resposta de text encara no s’ha marcat com correcta o incorrecta
- **THEN** continua visible com a pendent i els controls `Correcta` i `Incorrecta` continuen disponibles

#### Scenario: Continuar a la següent pregunta
- **WHEN** l’administrador o la TV prem `Continua` després de revisar les respostes
- **THEN** s’inicia la següent ronda i les respostes de la ronda anterior ja no es poden modificar des de la pantalla actual

### Requirement: Persistència de la correcció administrativa
Els canvis de validació SHALL quedar desats i SHALL sobreviure a una consulta posterior o reconnexió mentre la ronda actual encara és visible.

#### Scenario: Recarregar administració
- **WHEN** l’administrador recarrega la partida després de modificar una resposta
- **THEN** veu el resultat manual conservat

#### Scenario: Reconnexió durant la revisió
- **WHEN** un client torna a consultar la partida abans de prémer `Continua`
- **THEN** veu el resultat de validació més recent de cada resposta

### Requirement: Comandament remot de TV
Una TV vinculada SHALL poder modificar qualsevol resposta revelada i iniciar la següent pregunta, però SHALL quedar limitada a la partida Hitster BSO vinculada.

#### Scenario: Avançar des de TV
- **WHEN** la TV vinculada prem `Continua` després de revisar la ronda
- **THEN** s’inicia la següent ronda de la mateixa partida

#### Scenario: Acció no permesa
- **WHEN** una TV vinculada intenta finalitzar la partida o controlar una acció d’un altre joc
- **THEN** el servidor respon 403 i no modifica la partida
