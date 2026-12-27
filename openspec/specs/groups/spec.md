# groups Specification

## Purpose

Grups (sales/famílies) que agrupen participants; cada partida s’associa a un grup del mateix codi.

## Requirements

### Requirement: Creació de grups
`POST /api/groups` SHALL crear un grup amb codi de 6 caràcters hexadecimals per a un organitzador autenticat.

#### Scenario: Nom per defecte
- **WHEN** no s’indica nom o és buit
- **THEN** s’usa “Nova família”

#### Scenario: Sense sessió
- **WHEN** no hi ha organitzador
- **THEN** respon 401 amb `code: organizer_auth_required`

### Requirement: Consulta i membres
`GET /api/groups/:id` SHALL retornar el grup amb els seus membres i la seva presència, i `POST /api/groups/:id/members` SHALL afegir-hi un membre.

#### Scenario: Grup inexistent
- **WHEN** el codi no existeix
- **THEN** respon 404 “Grup no trobat”

#### Scenario: Afegir membre
- **WHEN** s’envia un nom
- **THEN** respon 201 amb el membre creat
