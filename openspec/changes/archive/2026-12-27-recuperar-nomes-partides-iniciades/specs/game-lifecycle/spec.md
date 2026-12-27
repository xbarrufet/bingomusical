## MODIFIED Requirements

### Requirement: Llistat de partides de l'amfitrió
`GET /api/games` SHALL retornar les partides iniciades (estat `playing`) de l'organitzador autenticat, amb codi, estat, data de creació, nombre de jugadors i nombre de cançons extretes.

#### Scenario: Llistat propi
- **WHEN** un organitzador autenticat demana el llistat
- **THEN** només rep les seves partides en estat `playing`

#### Scenario: Sales sense iniciar o tancades
- **WHEN** l'organitzador té partides en `lobby` o `finished`
- **THEN** no apareixen al llistat

#### Scenario: Sense autenticació
- **WHEN** la petició no porta organitzador autenticat
- **THEN** respon 401
