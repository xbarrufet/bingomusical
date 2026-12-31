## ADDED Requirements

### Requirement: Edició d'entrades BSO des de Settings
La pantalla `/settings` SHALL permetre editar en línia `track_title`, `title`, `localized_title`, `release_year` i `is_active` de cada entrada. `spotify_id` i `media_type` SHALL romandre immutables des d'aquesta pantalla.

#### Scenario: Edició correcta
- **WHEN** l'organitzador modifica el títol d'una entrada i la desa
- **THEN** la fila s'actualitza, la llista mostra el nou valor i la resta de camps no canvia

#### Scenario: Valors opcionals buits
- **WHEN** es desa l'edició amb el títol localitzat o l'any buits
- **THEN** es desen com a nuls

#### Scenario: Dades invàlides
- **WHEN** es desa una edició amb la cançó o el títol buits
- **THEN** es mostra l'error identificable a la fila i no es modifica cap dada

#### Scenario: Cancel·lació
- **WHEN** l'organitzador cancel·la l'edició
- **THEN** no es modifica res

#### Scenario: Importació
- **WHEN** l'organitzador vol afegir entrades noves
- **THEN** ho fa enganxant JSON al panell d'importació, que no s'utilitza per editar
