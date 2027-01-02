# Spec Delta

## ADDED Requirements

### Requirement: Carrera és seleccionable al Wizard
El catàleg del pas 1 SHALL mostrar Carrera com a joc disponible i seleccionable, seguint el mateix component visual i el mateix estat seleccionat que els altres jocs disponibles.

#### Scenario: Seleccionar Carrera
- **WHEN** l’organitzador selecciona Carrera al pas 1
- **THEN** Carrera queda seleccionat i el Wizard mostra el bloc comú i la zona de configuració pròpia de Carrera

#### Scenario: Canviar de joc després de seleccionar Carrera
- **WHEN** l’organitzador selecciona un altre joc disponible
- **THEN** el Wizard actualitza la configuració pròpia i les regles de playlist segons el joc seleccionat

### Requirement: Carrera utilitza el flux comú de playlist
El pas de playlist de Carrera SHALL reutilitzar la selecció comuna de playlist i crear la sala amb `gameType: carrera` i la playlist escollida.

#### Scenario: Selecció de playlist per Carrera
- **WHEN** l’organitzador tria una playlist vàlida per a Carrera i confirma
- **THEN** es crea una sala Carrera amb aquella playlist i el Wizard mostra el pas d’espera amb el codi i els jugadors

#### Scenario: Cap playlist disponible
- **WHEN** no hi ha cap playlist seleccionable per Carrera
- **THEN** el pas comú de playlist explica que cal una playlist amb cançons i no permet crear la sala

#### Scenario: Tornar a canviar la configuració
- **WHEN** l’organitzador torna al pas 1 abans de crear la sala
- **THEN** conserva les opcions comunes i específiques de Carrera que ja havia triat

### Requirement: Carrera amaga la configuració d’altres jocs
Quan s’ha seleccionat Carrera, el Wizard SHALL mostrar només les opcions comunes i les opcions pròpies de Carrera, sense límits de Bingo o Descobriment.

#### Scenario: Configuració de Carrera
- **WHEN** l’organitzador selecciona Carrera
- **THEN** el formulari mostra un selector de límit per punts o rondes i un valor numèric, sense camps de Bingo o Descobriment
