## ADDED Requirements

### Requirement: Llistat de partides de l'amfitrió
`GET /api/games` SHALL retornar les partides no tancades de l'organitzador autenticat, amb codi, estat, data de creació, nombre de jugadors i nombre de cançons extretes.

#### Scenario: Llistat propi
- **WHEN** un organitzador autenticat demana el llistat
- **THEN** només rep les seves partides amb estat diferent de `finished`

#### Scenario: Sense autenticació
- **WHEN** la petició no porta organitzador autenticat
- **THEN** respon 401

### Requirement: Tancament de partida
`POST /api/games/:id/close` SHALL passar la partida a `finished`, només per a l'amfitrió.

#### Scenario: Tancament correcte
- **WHEN** l'amfitrió tanca una partida
- **THEN** l'estat passa a `finished` i es persisteix

#### Scenario: Altre organitzador
- **WHEN** un organitzador que no n'és l'amfitrió intenta tancar-la
- **THEN** respon 403

#### Scenario: Partida tancada
- **WHEN** es fa `start`, `draw`, `pause`, `resume`, `reveal` o `playlist` sobre una partida `finished`
- **THEN** respon 409
