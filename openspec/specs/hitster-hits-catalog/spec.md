# hitster-hits-catalog Specification

## Purpose

Catàleg pla de cançons de Hits (Hitster Hits): una única taula identificada per `spotify_id`, consultable, importable i exportable en JSON, que serveix de memòria de dades confirmades i de referència.

## Requirements

### Requirement: Catàleg pla sense blocs
El sistema SHALL emmagatzemar les cançons de Hits en una única taula, sense agrupació per blocs, amb `spotify_id` únic.

#### Scenario: Cançó duplicada
- **WHEN** s'intenta crear una cançó amb un `spotify_id` ja existent
- **THEN** l'operació es rebutja amb un conflicte i no es crea una segona fila

#### Scenario: Cap concepte de bloc a l'API
- **WHEN** es consulta l'API del catàleg de Hits
- **THEN** no existeixen endpoints ni paràmetres de bloc (`blocks`, `blockId`)

### Requirement: Cerca per spotify_id a Hitster Hits
Hitster Hits SHALL resoldre les dades d'una cançó consultant el catàleg per `spotify_id`, donant prioritat a la cançó confirmada manualment sobre qualsevol altra dada del catàleg.

#### Scenario: Cançó confirmada
- **WHEN** el catàleg conté la cançó confirmada manualment
- **THEN** es fan servir les seves dades i es mostra com a confirmada

#### Scenario: Cançó només de referència
- **WHEN** el catàleg conté la cançó sense confirmació manual
- **THEN** es fan servir les seves dades com a referència sense marcar-la com a confirmada

#### Scenario: Confirmació sobre una cançó de referència
- **WHEN** l'organitzador confirma les dades d'una cançó que ja existeix al catàleg sense confirmar
- **THEN** la mateixa fila s'actualitza i queda confirmada, sense crear-ne una de nova

### Requirement: Migració de les dades existents
La migració SHALL conservar totes les cançons existents a la taula plana, tant a Supabase com a SQLite, i resoldre els duplicats de `spotify_id` quedant-se amb una única fila.

#### Scenario: Duplicat entre blocs
- **WHEN** un mateix `spotify_id` existia en més d'un bloc
- **THEN** es conserva la fila confirmada manualment; si cap ho està, es conserva la d'actualització més recent

#### Scenario: Sense pèrdua
- **WHEN** acaba la migració
- **THEN** el nombre de cançons és igual al nombre de `spotify_id` distints d'abans i les dades originals romanen a taules `_legacy` per a rollback

#### Scenario: Migració repetida
- **WHEN** la migració s'aplica sobre una base ja migrada
- **THEN** no modifica cap dada ni falla

### Requirement: Retirada de Hitster musical
El sistema SHALL deixar de permetre crear partides de tipus `hitster-music` i de mostrar-lo al wizard.

#### Scenario: Wizard
- **WHEN** l'organitzador crea una partida Hitster
- **THEN** només hi ha les variants BSO i Hits, sense selector de bloc

#### Scenario: Creació directa
- **WHEN** s'envia una petició de crear una partida `hitster-music`
- **THEN** es rebutja amb un error de tipus de joc no disponible

#### Scenario: Partides antigues
- **WHEN** existeix una partida `hitster-music` ja desada
- **THEN** no trenca les llistes ni l'arrencada del servidor

### Requirement: Importació de cançons
La importació SHALL acceptar un array pla de cançons, validar-lo sencer abans d'escriure i aplicar-lo de manera atòmica.

#### Scenario: Array vàlid
- **WHEN** s'envia un array de cançons vàlides amb `spotify_id`, `cancion`, `nombre`, `tipo` i `anio_publicacion`
- **THEN** totes s'afegeixen al catàleg

#### Scenario: Dades invàlides o duplicades
- **WHEN** alguna cançó és invàlida o el seu `spotify_id` ja existeix
- **THEN** es rebutja tot el lot amb un error identificable i no s'escriu res

### Requirement: Exportació JSON del catàleg de Hits
La pantalla `/settings/hits` SHALL oferir un botó d'exportació al costat del d'importació que descarregui un fitxer JSON amb un array de cançons en el format que accepta la importació.

#### Scenario: Exportació amb filtres
- **WHEN** l'organitzador prem «Exportar JSON» amb cerca o estat actius
- **THEN** es descarrega un `.json` amb les cançons filtrades, cadascuna amb `spotify_id`, `cancion`, `nombre`, `tipo` i `anio_publicacion`

#### Scenario: Reimportació
- **WHEN** el fitxer exportat s'importa en un catàleg buit
- **THEN** la importació l'accepta sense errors i reprodueix les mateixes cançons

#### Scenario: Cap cançó
- **WHEN** la llista filtrada és buida
- **THEN** no es descarrega res i es mostra un missatge que no hi ha res a exportar

### Requirement: Edició de cançons des de Settings
La pantalla `/settings/hits` SHALL permetre editar `track_title`, `artist_name`, `artist_type`, `release_year` i `is_active` de cada cançó. El `spotify_id` SHALL romandre immutable.

#### Scenario: Edició correcta
- **WHEN** l'organitzador modifica el títol d'una cançó i desa
- **THEN** la fila s'actualitza, la llista mostra el nou valor i la resta de camps no canvia

#### Scenario: Cançó confirmada per l'edició
- **WHEN** es desa una edició de dades d'una cançó de referència
- **THEN** la cançó queda confirmada manualment i Hitster Hits la prioritza

#### Scenario: Dades invàlides
- **WHEN** es desa un any fora de rang, un tipus d'artista no permès o un camp obligatori buit
- **THEN** es mostra l'error identificable al formulari i no es modifica cap dada

#### Scenario: Cancel·lació
- **WHEN** l'organitzador cancel·la l'edició
- **THEN** no es modifica res

### Requirement: Actualització parcial per l'API
`PATCH /api/hitster/hits/tracks/:id` SHALL acceptar qualsevol subconjunt dels camps editables, validar-los i respondre amb la cançó actualitzada. Un `spotify_id` en el cos SHALL ser rebutjat.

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

### Requirement: Reproducció de cançons des de la llista de Hits
Cada fila de la llista de `/settings/hits` SHALL tenir un botó Play que reprodueixi la cançó al dispositiu Spotify de l'organitzador i es converteixi en Pausa mentre sona. Només una cançó SHALL sonar alhora.

#### Scenario: Reproduir i pausar
- **WHEN** l'organitzador prem Play en una fila i després Pausa
- **THEN** la cançó sona i s'atura, i el botó alterna entre els dos estats

#### Scenario: Canvi de cançó
- **WHEN** prem Play en una altra fila mentre en sona una
- **THEN** sona la nova i només aquesta fila mostra Pausa

#### Scenario: No es pot reproduir
- **WHEN** Spotify no està connectat o no hi ha cap dispositiu disponible
- **THEN** la fila mostra l'avís corresponent i el botó torna a Play

#### Scenario: Fila en edició
- **WHEN** una fila és en mode edició
- **THEN** la reproducció no s'interromp ni es perd l'estat dels botons de la resta de files

### Requirement: Tipus de joc Hitster Hits
El tipus de joc de Hits SHALL ser `hitster-hits` al catàleg de jocs, a la creació de partides i a les partides desades. El valor anterior `hitster-custom` NO SHALL acceptar-se per crear partides, però les partides ja desades amb aquest valor SHALL continuar funcionant com a `hitster-hits`.

#### Scenario: Crear una partida Hits
- **WHEN** s'envia una petició de crear una partida amb `gameType: 'hitster-hits'` i una playlist vàlida
- **THEN** es crea la partida amb aquest tipus i apareix amb el nom «Hitster Hits» al catàleg i al wizard

#### Scenario: Valor anterior a la creació
- **WHEN** s'envia una petició de crear una partida amb `gameType: 'hitster-custom'`
- **THEN** es rebutja amb un error de joc desconegut i no es crea cap partida

#### Scenario: Partida desada amb el valor anterior
- **WHEN** es carrega una partida desada amb `gameType: 'hitster-custom'`
- **THEN** es tracta com a `hitster-hits`, amb les seves rondes, jugadors i revisió de dades intactes

#### Scenario: Migració de les dades
- **WHEN** s'aplica la migració sobre una base amb partides `hitster-custom`
- **THEN** passen a `hitster-hits`, sense modificar la resta de dades, i tornar-la a aplicar no canvia res
