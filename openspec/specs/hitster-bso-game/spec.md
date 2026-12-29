# hitster-bso-game Specification

## Purpose
Defineix el primer cicle jugable de Hitster BSO: rondes temporitzades amb preguntes sobre pel·lícules i sèries, respostes dels jugadors, taulells de colors i detecció de guanyadors.

## Requirements

### Requirement: Configuració Basic de Hitster BSO
Hitster BSO SHALL funcionar amb dificultat `basic` i SHALL permetre configurar els segons de reproducció, amb 25 segons per defecte.

#### Scenario: Configuració per defecte
- **WHEN** es crea una partida Hitster BSO sense configuració de dificultat ni durada
- **THEN** la partida conserva `difficulty: basic` i `songSeconds: 25`

#### Scenario: Durada configurada
- **WHEN** l’organitzador indica una durada vàlida en segons
- **THEN** cada ronda usa aquesta durada

#### Scenario: Expert encara no implementat
- **WHEN** es demana una dificultat diferent de `basic`
- **THEN** la creació de la partida és rebutjada amb un error de configuració

### Requirement: Taulell de colors
Cada jugador SHALL rebre un taulell de 5×5 amb exactament cinc caselles verdes, roses, morades, grogues i blaves, distribuïdes aleatòriament.

#### Scenario: Generació del taulell
- **WHEN** un jugador rep el seu taulell Hitster BSO
- **THEN** el taulell té 25 caselles, cinc de cada color i cap casella marcada inicialment

#### Scenario: Taulells independents
- **WHEN** dos jugadors reben el taulell de la mateixa partida
- **THEN** cadascun pot tenir una distribució de colors diferent

### Requirement: Nova ronda
L’administrador SHALL poder iniciar manualment una ronda i el servidor SHALL triar aleatòriament una entrada activa del catàleg Hitster que encara no s’hagi jugat.

#### Scenario: Iniciar ronda
- **WHEN** l’administrador prem «Nova pregunta» i la partida no té una ronda activa
- **THEN** es crea una ronda amb una entrada Hitster, un color, una hora d’inici i un `deadline`

#### Scenario: Catàleg esgotat
- **WHEN** no queden entrades actives no jugades
- **THEN** no s’inicia cap ronda i l’administrador rep un error explicatiu

#### Scenario: Ronda concurrent
- **WHEN** l’administrador intenta iniciar una nova ronda mentre encara n’hi ha una d’activa
- **THEN** la petició és rebutjada i la ronda activa no canvia

### Requirement: Preguntes Basic per color
La ronda SHALL associar un color amb una pregunta i una resposta esperada derivades de l’entrada Hitster seleccionada.

#### Scenario: Verd
- **WHEN** la ronda és verda
- **THEN** la pregunta demana si la BSO correspon a una sèrie o a una pel·lícula

#### Scenario: Rosa
- **WHEN** la ronda és rosa o fúcsia
- **THEN** la pregunta demana si l’estrena és abans o després de l’any 2000

#### Scenario: Morat
- **WHEN** la ronda és morada
- **THEN** la pregunta demana la dècada i la resposta esperada és el primer any de la dècada, entre 1930 i 2030

#### Scenario: Groc
- **WHEN** la ronda és groga
- **THEN** la pregunta demana el títol de la pel·lícula o sèrie

#### Scenario: Blau
- **WHEN** la ronda és blava
- **THEN** la pregunta demana l’any d’estrena amb quatre dígits

### Requirement: Reproducció i temps de resposta
La cançó de la ronda SHALL sonar durant la durada configurada i el servidor SHALL tancar automàticament la fase de resposta quan arribi el `deadline`.

#### Scenario: Cançó en joc
- **WHEN** comença una ronda
- **THEN** la cançó associada es reprodueix a partir del seu identificador de Spotify i les pantalles mostren el compte enrere

#### Scenario: Resposta abans del límit
- **WHEN** un jugador envia una resposta abans del `deadline`
- **THEN** la resposta es desa una sola vegada per a aquella ronda

#### Scenario: Resposta fora de temps
- **WHEN** un jugador envia una resposta després del `deadline`
- **THEN** la resposta és rebutjada i no afecta la ronda

### Requirement: Validació de respostes
Les respostes sí/no i numèriques SHALL validar-se automàticament; les respostes de títol SHALL requerir validació de l’administrador.

#### Scenario: Tipus i abans/després
- **WHEN** el jugador respon una pregunta verda o rosa
- **THEN** el servidor indica si la resposta és correcta segons les dades del catàleg

#### Scenario: Dècada
- **WHEN** el jugador selecciona una dècada morada
- **THEN** és correcta si coincideix amb `floor(release_year / 10) * 10`

#### Scenario: Any amb marge
- **WHEN** el jugador envia un any blau de quatre dígits
- **THEN** és correcte si la diferència absoluta amb l’any d’estrena és com a màxim 4

#### Scenario: Títol pendent
- **WHEN** el jugador envia un títol groc
- **THEN** queda pendent de decisió de l’administrador i no es marca automàticament com a correcta

### Requirement: Revelació de ronda
Administració i TV SHALL mostrar els jugadors que ja han contestat i SHALL revelar les respostes i la solució quan la ronda acaba.

#### Scenario: Participants que han contestat
- **WHEN** una ronda està activa i alguns jugadors han respost
- **THEN** administració i TV mostren aquests jugadors separats dels que encara esperen

#### Scenario: Fi automàtic
- **WHEN** arriba el `deadline`
- **THEN** el servidor tanca la recepció de respostes i administració i TV mostren la solució i els resultats

### Requirement: Marcatge i línia guanyadora
Un jugador amb resposta correcta SHALL poder marcar una casella no marcada del color de la ronda; després de cada marcatge el sistema SHALL comprovar files, columnes i diagonals.

#### Scenario: Marcatge correcte
- **WHEN** un jugador amb resposta correcta selecciona una casella lliure del color de la ronda
- **THEN** la casella queda marcada i el sistema comprova si ha completat una línia

#### Scenario: Color incorrecte
- **WHEN** un jugador intenta marcar una casella d’un color diferent del de la ronda
- **THEN** el marcatge és rebutjat

#### Scenario: Jugador sense resposta correcta
- **WHEN** un jugador sense resposta correcta intenta marcar una casella
- **THEN** el marcatge és rebutjat

#### Scenario: Guanyadors múltiples
- **WHEN** dos o més jugadors completen una línia en la mateixa ronda
- **THEN** tots queden registrats com a guanyadors

#### Scenario: Final de partida
- **WHEN** almenys un jugador completa una línia horitzontal, vertical o diagonal
- **THEN** la partida passa a estat finalitzat i mostra tots els guanyadors

### Requirement: Pantalla específica del jugador
La pantalla del jugador SHALL mostrar el taulell de colors i el control de resposta corresponent al color de la ronda.

#### Scenario: Controls sí/no
- **WHEN** la ronda és verda o rosa
- **THEN** el jugador veu opcions de selecció única

#### Scenario: Control de dècada
- **WHEN** la ronda és morada
- **THEN** el jugador veu un desplegable amb dècades de 1930 a 2030

#### Scenario: Control de títol
- **WHEN** la ronda és groga
- **THEN** el jugador veu un camp de text lliure

#### Scenario: Control d’any
- **WHEN** la ronda és blava
- **THEN** el jugador veu un teclat o camp numèric de quatre dígits
