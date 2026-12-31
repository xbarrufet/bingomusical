## ADDED Requirements

### Requirement: Edició de cançons des de Settings
La pantalla `/settings/music` SHALL permetre editar `track_title`, `artist_name`, `artist_type`, `release_year` i `is_active` de cada cançó. El `spotify_id` SHALL romandre immutable.

#### Scenario: Edició correcta
- **WHEN** l'organitzador modifica el títol d'una cançó i desa
- **THEN** la fila s'actualitza, la llista mostra el nou valor i la resta de camps no canvia

#### Scenario: Cançó confirmada per l'edició
- **WHEN** es desa una edició de dades d'una cançó de referència
- **THEN** la cançó queda confirmada manualment i Hitster Custom la prioritza

#### Scenario: Dades invàlides
- **WHEN** es desa un any fora de rang, un tipus d'artista no permès o un camp obligatori buit
- **THEN** es mostra l'error identificable al formulari i no es modifica cap dada

#### Scenario: Cancel·lació
- **WHEN** l'organitzador cancel·la l'edició
- **THEN** no es modifica res

### Requirement: Actualització parcial per l'API
`PATCH /api/hitster/music/tracks/:id` SHALL acceptar qualsevol subconjunt dels camps editables, validar-los i respondre amb la cançó actualitzada. Un `spotify_id` en el cos SHALL ser rebutjat.

#### Scenario: Actualització parcial
- **WHEN** s'envia només `{ "releaseYear": 1999 }`
- **THEN** respon 200 amb la cançó actualitzada i la resta de camps intactes

#### Scenario: Camp invàlid o no editable
- **WHEN** el cos conté un valor invàlid o `spotify_id`
- **THEN** respon 400 amb `code: validation_error` i no modifica res

#### Scenario: Cançó inexistent
- **WHEN** l'identificador no existeix
- **THEN** respon 404

#### Scenario: Sense sessió
- **WHEN** es crida sense organitzador autenticat
- **THEN** respon 401 i no exposa dades
