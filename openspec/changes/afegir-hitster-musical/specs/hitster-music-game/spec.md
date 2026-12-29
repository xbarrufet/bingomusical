# Spec Delta

## Purpose

Defineix el cicle jugable de Hitster musical: partides basades en un bloc, rondes temporitzades, preguntes de música Basic i Expert, respostes, playback i victòria amb el taulell de colors compartit amb Hitster BSO.

## ADDED Requirements

### Requirement: Configuració de Hitster musical
Hitster musical SHALL acceptar les dificultats `basic` i `expert`, amb una durada de reproducció de 25 segons per defecte i un bloc musical obligatori.

#### Scenario: Configuració per defecte
- **WHEN** es crea una partida musical sense dificultat ni durada
- **THEN** conserva `difficulty: basic` i `songSeconds: 25`

#### Scenario: Bloc obligatori
- **WHEN** es crea una partida sense un bloc actiu vàlid
- **THEN** la creació és rebutjada i no es crea la sala

### Requirement: Partida vinculada a un bloc
Cada partida SHALL conservar el bloc seleccionat i SHALL utilitzar únicament cançons actives d’aquest bloc durant les seves rondes.

#### Scenario: Crear amb Temazos
- **WHEN** l’organitzador crea una partida seleccionant «Temazos»
- **THEN** la sala conserva l’identificador i el nom del bloc i les rondes només poden usar cançons de «Temazos»

#### Scenario: Bloc desactivat després de crear
- **WHEN** el bloc d’una partida existent es desactiva
- **THEN** la partida conserva la seva selecció i pot acabar les seves rondes amb les dades ja seleccionades

### Requirement: Taulell musical de colors
Cada jugador SHALL rebre un taulell 5×5 amb exactament cinc caselles verdes, roses, morades, grogues i blaves, distribuïdes aleatòriament.

#### Scenario: Generació del taulell
- **WHEN** un jugador entra en una partida musical iniciada
- **THEN** rep 25 caselles, cinc de cada color i cap casella marcada inicialment

### Requirement: Ronda musical sense repeticions
L’administrador SHALL poder iniciar una ronda i el servidor SHALL triar aleatòriament una cançó activa no utilitzada del bloc seleccionat.

#### Scenario: Iniciar ronda
- **WHEN** l’administrador inicia una pregunta sense una ronda activa
- **THEN** es crea una ronda amb cançó, color, hora d’inici i deadline

#### Scenario: Catàleg esgotat
- **WHEN** totes les cançons actives del bloc ja s’han jugat
- **THEN** no s’inicia cap ronda nova i es retorna un error explicatiu

### Requirement: Preguntes Basic per color
En dificultat Basic, la ronda SHALL usar la pregunta i validació corresponents al seu color musical.

#### Scenario: Verd Basic
- **WHEN** la ronda és verda
- **THEN** demana si l’intèrpret és una persona sola o un grup i valida `artista` o `grupo`

#### Scenario: Rosa Basic
- **WHEN** la ronda és rosa
- **THEN** demana si la cançó és anterior o posterior a l’any 2000 i valida abans de 2000 o a partir de 2000

#### Scenario: Groc Basic
- **WHEN** la ronda és groga
- **THEN** demana l’any i és correcta si queda dins d’un marge absolut de quatre anys

#### Scenario: Morat Basic
- **WHEN** la ronda és morada
- **THEN** demana la dècada i és correcta si coincideix amb la dècada de l’any de publicació

#### Scenario: Blau Basic
- **WHEN** la ronda és blava
- **THEN** demana l’any i és correcta si queda dins d’un marge absolut de dos anys

### Requirement: Preguntes Expert per color
En dificultat Expert, la ronda SHALL usar preguntes de precisió musical segons el color.

#### Scenario: Verd Expert
- **WHEN** la ronda és verda
- **THEN** demana el títol exacte de la cançó i requereix coincidència amb el títol emmagatzemat

#### Scenario: Rosa Expert
- **WHEN** la ronda és rosa
- **THEN** demana l’any exacte i només accepta l’any de publicació exacte

#### Scenario: Groc Expert
- **WHEN** la ronda és groga
- **THEN** demana el nom de l’artista o banda i requereix coincidència amb l’intèrpret emmagatzemat

#### Scenario: Morat Expert
- **WHEN** la ronda és morada
- **THEN** demana la dècada i valida la dècada de l’any de publicació

#### Scenario: Blau Expert
- **WHEN** la ronda és blava
- **THEN** demana l’any i és correcta si queda dins d’un marge absolut de tres anys

### Requirement: Respostes i revelació
Les respostes SHALL quedar associades a la ronda i la solució SHALL romandre oculta al jugador fins que expiri el deadline.

#### Scenario: Resposta dins del temps
- **WHEN** un jugador respon abans del deadline
- **THEN** la resposta es desa una sola vegada i es mostra el seu estat corresponent

#### Scenario: Resposta fora de temps
- **WHEN** un jugador respon després del deadline
- **THEN** la resposta és rebutjada i no modifica la ronda

#### Scenario: Deadline
- **WHEN** expira el deadline
- **THEN** la ronda es revela amb cançó, artista, any i resultat de validació adequats a la dificultat

### Requirement: Marcatge local de confiança
La graella musical SHALL permetre que el jugador marqui i desmarqui caselles localment, sense validar la línia ni convertir-la en un estat de partida al servidor.

#### Scenario: Marcatge local
- **WHEN** el jugador toca una casella del seu taulell
- **THEN** la casella canvia d’estat localment i no s’envia cap petició a l’API de marcatge

#### Scenario: Línia completada
- **WHEN** un jugador completa una línia horitzontal, vertical o diagonal
- **THEN** la pantalla pot mostrar l’avís local de línia i la partida continua en estat `playing`

### Requirement: Vistes segons audiència
Les vistes d’Admin, TV i jugador SHALL exposar només la informació musical adequada a cada audiència i SHALL ocultar la solució mentre la ronda està activa.

#### Scenario: Vista de jugador
- **WHEN** el jugador consulta una ronda activa
- **THEN** veu el color, la pregunta, el compte enrere i el seu estat, però no la solució

#### Scenario: Vista d’administració
- **WHEN** l’organitzador consulta una ronda activa o revelada
- **THEN** veu la cançó, l’artista, l’any, el bloc i les respostes necessàries per revisar la ronda
