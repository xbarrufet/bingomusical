# Spec Delta

## MODIFIED Requirements

### Requirement: Permisos de l’amfitrió
Només l’organitzador que ha creat la partida SHALL poder consultar la vista d’administració i controlar-la. Com a única excepció, una TV vinculada a la partida SHALL poder executar `pause`, `resume`, `reveal`, `draw` i l'ajust de la sincronització de la lletra (`lyrics/offset`) amb el seu token de control; qualsevol altra acció continua reservada a l’organitzador.

#### Scenario: Altre organitzador
- **WHEN** un organitzador diferent de l’amfitrió intenta controlar la partida
- **THEN** respon 403

#### Scenario: Partida inexistent
- **WHEN** el codi no existeix (la cerca no distingeix majúscules)
- **THEN** respon 404 “Partida no trobada”

#### Scenario: TV vinculada executa una acció permesa
- **WHEN** una TV vinculada a la partida executa `pause`, `resume`, `reveal`, `draw` o `lyrics/offset` amb el seu token
- **THEN** l’acció s’aplica com si l’hagués executada l’amfitrió

#### Scenario: TV vinculada intenta una altra acció
- **WHEN** una TV vinculada intenta `close`, `start`, `playlist` o qualsevol altra acció amb el seu token
- **THEN** respon 403

#### Scenario: Token d’una partida tancada
- **WHEN** una TV usa el token d’una partida `finished`
- **THEN** la petició es rebutja i no es modifica la partida
