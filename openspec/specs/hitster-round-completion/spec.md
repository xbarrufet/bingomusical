# hitster-round-completion Specification

## Purpose

Permet tancar una ronda Hitster tan bon punt tots els jugadors requerits han respost, reduint esperes i mantenint el mateix resultat de pausa, revelació i validació que el tancament per temps.

## Requirements

### Requirement: Finalització quan tots han respost
Una ronda Hitster SHALL finalitzar immediatament quan tots els jugadors registrats en iniciar-la hagin enviat una resposta, sense esperar el `deadline`.

#### Scenario: Darrera resposta rebuda
- **WHEN** l’últim jugador requerit envia la seva resposta durant una ronda activa
- **THEN** la ronda deixa l’estat `answering` i passa a l’estat final de respostes revelades

#### Scenario: Encara falten respostes
- **WHEN** només una part dels jugadors requerits ha respost
- **THEN** la ronda continua en estat `answering` i la música continua segons el temps configurat

#### Scenario: Partida sense jugadors
- **WHEN** una ronda no té cap jugador requerit
- **THEN** no es tanca per aquesta regla i continua aplicant-se el `deadline`

### Requirement: Finalització anticipada equivalent al deadline
La finalització per totes les respostes SHALL pausar la reproducció, conservar totes les respostes, calcular la solució i impedir noves respostes igual que la finalització per `deadline`.

#### Scenario: Pausa i solució
- **WHEN** la darrera resposta tanca la ronda
- **THEN** Spotify rep la pausa i Admin, TV i player poden veure l’estat final i la solució

#### Scenario: Resposta de text pendent
- **WHEN** la darrera resposta és un títol o un altre text que requereix revisió manual
- **THEN** la ronda es tanca però la resposta conserva l’estat `pending` fins que l’administrador la validi

#### Scenario: Resposta posterior
- **WHEN** un jugador intenta respondre després de la finalització anticipada
- **THEN** el servidor rebutja la resposta com una ronda ja tancada

### Requirement: Finalització idempotent
El tancament anticipat SHALL ser idempotent i SHALL coexistir amb el tancament per `deadline` sense reobrir ni pausar repetidament la mateixa ronda.

#### Scenario: Consultes concurrents
- **WHEN** diverses peticions consulten o processen la ronda després de l’última resposta
- **THEN** la solució i l’estat final es conserven i la pausa no es repeteix

#### Scenario: Deadline simultani
- **WHEN** la darrera resposta arriba al mateix temps que una comprovació del `deadline`
- **THEN** la ronda acaba una sola vegada en estat final i manté totes les respostes
