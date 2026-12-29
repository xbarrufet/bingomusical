# hitster-bso-round-validation Specification

## Purpose
Permet a l’administrador revisar, corregir i confirmar les respostes d’una ronda Hitster BSO abans que els jugadors puguin marcar caselles.

## Requirements

### Requirement: Estat de validació per resposta
Cada resposta d’una ronda SHALL conservar un resultat de validació separat del resultat automàtic i SHALL poder estar pendent, correcta o incorrecta.

#### Scenario: Resposta automàtica correcta
- **WHEN** una resposta numèrica o sí/no és correcta segons el servidor
- **THEN** apareix amb validació correcta per defecte

#### Scenario: Resposta de text pendent
- **WHEN** acaba el temps i hi ha una resposta de títol
- **THEN** apareix com a pendent de validació administrativa

### Requirement: Revisió administrativa de respostes
Quan acaba el temps, administració i TV vinculada SHALL veure totes les respostes amb un control OK editable i SHALL poder modificar tant els resultats automàtics com els pendents.

#### Scenario: Correcció manual d’un automàtic
- **WHEN** l’administrador desmarca una resposta automàticament correcta
- **THEN** la resposta passa a incorrecta i el jugador perd el dret a marcar

#### Scenario: Validació manual d’un títol
- **WHEN** l’administrador marca OK en una resposta de text pendent
- **THEN** la resposta passa a correcta i queda preparada per al marcatge

#### Scenario: Feedback visual
- **WHEN** una resposta està validada com a correcta
- **THEN** la targeta de resposta del jugador es mostra en verd tant a administració com a TV

#### Scenario: Validació des de TV
- **WHEN** una TV vinculada marca o desmarca el control OK d’un jugador
- **THEN** el resultat validat s’actualitza per a Admin, TV i jugador

### Requirement: Estat de respostes a administració i TV
Administració i TV SHALL diferenciar els jugadors que ja han contestat dels que encara estan pendents mentre la ronda està activa.

#### Scenario: Ronda activa
- **WHEN** només alguns jugadors han enviat una resposta
- **THEN** les dues pantalles mostren els enviats i els pendents en grups diferenciats

#### Scenario: Ronda sense respostes
- **WHEN** encara no ha contestat cap jugador
- **THEN** tots els jugadors connectats apareixen com a pendents

### Requirement: Confirmació de ronda
L’administrador o una TV vinculada SHALL confirmar explícitament la validació de la ronda abans que qualsevol jugador pugui marcar una casella.

#### Scenario: Confirmació incompleta
- **WHEN** encara hi ha respostes pendents de validació
- **THEN** el botó de confirmació roman desactivat o exigeix resoldre-les abans

#### Scenario: Confirmació correcta
- **WHEN** l’administrador confirma la ronda amb totes les respostes resoltes
- **THEN** la ronda queda confirmada i els jugadors amb resposta OK poden marcar una casella del color de la pregunta

#### Scenario: Confirmació des de TV
- **WHEN** una TV vinculada confirma la ronda amb totes les respostes resoltes
- **THEN** la ronda queda confirmada amb el mateix resultat que si ho fes l’administrador

#### Scenario: Intent abans de confirmar
- **WHEN** un jugador amb resposta correcta intenta marcar abans de la confirmació
- **THEN** el servidor rebutja el marcatge

### Requirement: Persistència de la correcció administrativa
Els canvis de validació i la confirmació de ronda SHALL quedar desats i SHALL sobreviure a una consulta posterior o reconnexió.

#### Scenario: Recarregar administració
- **WHEN** l’administrador recarrega la partida després de modificar una resposta
- **THEN** veu el resultat manual conservat

#### Scenario: Reconnexió del jugador
- **WHEN** un jugador torna després de confirmar la ronda
- **THEN** veu que pot marcar només si la seva resposta està validada com a correcta

### Requirement: Comandament remot de TV
Una TV vinculada SHALL poder validar respostes, confirmar la ronda i iniciar la següent pregunta, però SHALL quedar limitada a la partida Hitster BSO vinculada.

#### Scenario: Avançar des de TV
- **WHEN** la TV vinculada prem «Nova pregunta» després de confirmar la ronda
- **THEN** s’inicia la següent ronda de la mateixa partida

#### Scenario: Acció no permesa
- **WHEN** una TV vinculada intenta finalitzar la partida o controlar una acció d’un altre joc
- **THEN** el servidor respon 403 i no modifica la partida
