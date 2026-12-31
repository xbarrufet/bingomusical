## REMOVED Requirements

### Requirement: Finalització quan tots han respost
**Reason**: La ronda ja no es tanca automàticament; es tanca només quan l'administrador prem Revela.
**Migration**: Veure `hitster-round-reveal`.

### Requirement: Finalització anticipada equivalent al deadline
**Reason**: Sense tancament anticipat ni per deadline no hi ha cap finalització automàtica equivalent.
**Migration**: La solució, la fi d'respostes i la validació s'activen amb la revelació.

### Requirement: Finalització idempotent
**Reason**: Ja no hi ha tancament anticipat ni per deadline; es substitueix per un requisit de no-tancament automàtic.
**Migration**: Veure `hitster-round-reveal` per a la revelació idempotent.

## ADDED Requirements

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
