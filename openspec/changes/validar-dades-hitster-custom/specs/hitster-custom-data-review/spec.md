# Spec Delta

## Purpose

Permet a l’organitzador revisar i corregir manualment les dades musicals d’una cançó de Hitster Custom i conservar-les com a dades fiables per a futures partides.

## ADDED Requirements

### Requirement: Confirmació de dades de la cançó
El sistema SHALL permetre confirmar les dades de la cançó actual amb l’acció «Dades OK» des de l’administració o una TV vinculada amb permisos de control.

#### Scenario: Confirmació correcta des de l’administració
- **WHEN** l’organitzador prem «Dades OK» amb les dades obligatòries completes
- **THEN** la cançó es desa al bloc `Custom`, queda marcada com a revisada i la interfície mostra l’estat confirmat

#### Scenario: Confirmació correcta des de la TV
- **WHEN** una TV vinculada prem «Dades OK» durant una ronda que ja mostra les dades
- **THEN** la mateixa cançó queda desada al bloc `Custom` amb la mateixa validació i l’administració rep l’estat actualitzat

#### Scenario: Confirmació sense dades suficients
- **WHEN** s’intenta confirmar una cançó sense tipus d’intèrpret, nom requerit o any vàlid
- **THEN** la petició es rebutja amb un error de validació i no es crea ni actualitza cap entrada

### Requirement: Edició manual de dades
El sistema SHALL mostrar «Editar dades» amb els camps preomplerts a partir de les dades resoltes de l’API i Spotify, i permetre editar el tipus d’intèrpret, el nom del grup i l’any abans de confirmar la cançó.

#### Scenario: Formulari preomplert amb dades resoltes
- **WHEN** l’usuari obre «Editar dades» per una cançó amb dades de l’API o Spotify
- **THEN** el formulari mostra els valors disponibles de tipus, nom d’intèrpret/grup i any, sense obligar a reescriure’ls

#### Scenario: Dades absents a les fonts
- **WHEN** una font no retorna un dels camps editables però la resta de dades sí que existeix
- **THEN** només el camp sense valor queda buit i els altres camps es mantenen preomplerts

#### Scenario: Editar una cançó de grup
- **WHEN** l’usuari selecciona «Grup», escriu el nom del grup i introdueix un any de quatre dígits
- **THEN** el formulari permet desar els canvis i la vista actualitza les dades mostrades

#### Scenario: Editar una cançó solista
- **WHEN** l’usuari selecciona «Solista» i introdueix un any de quatre dígits
- **THEN** el formulari permet desar sense exigir el camp de grup i conserva el nom de l’intèrpret disponible

#### Scenario: Any amb format incorrecte
- **WHEN** l’usuari introdueix un any que no té exactament quatre dígits numèrics
- **THEN** el formulari mostra l’error al camp i no envia la petició

### Requirement: Persistència dual del bloc Custom
Les dades confirmades SHALL persistir al bloc musical `Custom` mitjançant la mateixa interfície funcional en Supabase i en SQLite/mode local.

#### Scenario: Primera confirmació
- **WHEN** es confirma una cançó que no existeix al bloc `Custom`
- **THEN** es crea una única pista amb `spotify_id`, títol, artista, tipus, any i marca de revisió manual

#### Scenario: Confirmació repetida
- **WHEN** es confirma una cançó que ja existeix al bloc `Custom`
- **THEN** s’actualitza la pista existent per `spotify_id` i no se’n crea una duplicada

#### Scenario: Reinici del mode local
- **WHEN** el servidor es reinicia després d’una confirmació en SQLite
- **THEN** la pista confirmada continua disponible al bloc `Custom`

### Requirement: Accés restringit a les accions de revisió
Les accions de consulta, edició i confirmació SHALL requerir autenticació d’organitzador o una sessió de TV vinculada a la partida corresponent.

#### Scenario: Petició sense permisos
- **WHEN** un client sense sessió d’organitzador ni token de TV intenta editar o confirmar dades
- **THEN** el servidor respon 401 o 403 i no modifica el bloc `Custom`

#### Scenario: TV d’una altra partida
- **WHEN** una TV vinculada a una partida intenta confirmar dades d’una altra sala
- **THEN** la petició es rebutja amb 403
