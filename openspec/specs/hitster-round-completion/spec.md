# hitster-round-completion Specification

## Purpose

Permet tancar una ronda Hitster tan bon punt tots els jugadors requerits han respost, reduint esperes i mantenint el mateix resultat de pausa, revelació i validació que el tancament per temps.

## Requirements

### Requirement: Cap tancament automàtic de la ronda
Una ronda Hitster SHALL romandre `answering` fins que l'administrador la reveli, tant si ha passat el deadline com si tots els jugadors han respost.

#### Scenario: Tots han respost
- **WHEN** l'últim jugador requerit envia la seva resposta
- **THEN** la ronda continua `answering` i la reproducció no canvia

#### Scenario: Deadline assolit
- **WHEN** expira el deadline
- **THEN** només es pausa la cançó; la ronda continua `answering`

#### Scenario: Resposta de text pendent
- **WHEN** una resposta de títol o text requereix revisió manual en revelar
- **THEN** conserva l'estat `pending` fins que l'administrador la validi
