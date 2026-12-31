# hitster-hits-catalog Specification

## Purpose

Catàleg pla de cançons de Hits (Hitster Custom): una única taula identificada per `spotify_id`, consultable, importable i exportable en JSON, que serveix de memòria de dades confirmades i de referència.

## Requirements

### Requirement: Catàleg pla sense blocs
El sistema SHALL emmagatzemar les cançons de Hits en una única taula, sense agrupació per blocs, amb `spotify_id` únic.

#### Scenario: Cançó duplicada
- **WHEN** s'intenta crear una cançó amb un `spotify_id` ja existent
- **THEN** l'operació es rebutja amb un conflicte i no es crea una segona fila

#### Scenario: Cap concepte de bloc a l'API
- **WHEN** es consulta l'API del catàleg musical
- **THEN** no existeixen endpoints ni paràmetres de bloc (`blocks`, `blockId`)

### Requirement: Cerca per spotify_id a Hitster Custom
Hitster Custom SHALL resoldre les dades d'una cançó consultant el catàleg per `spotify_id`, donant prioritat a la cançó confirmada manualment sobre qualsevol altra dada del catàleg.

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
- **THEN** només hi ha les variants BSO i Hits (Custom), sense selector de bloc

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
La pantalla `/settings/music` SHALL oferir un botó d'exportació al costat del d'importació que descarregui un fitxer JSON amb un array de cançons en el format que accepta la importació.

#### Scenario: Exportació amb filtres
- **WHEN** l'organitzador prem «Exportar JSON» amb cerca o estat actius
- **THEN** es descarrega un `.json` amb les cançons filtrades, cadascuna amb `spotify_id`, `cancion`, `nombre`, `tipo` i `anio_publicacion`

#### Scenario: Reimportació
- **WHEN** el fitxer exportat s'importa en un catàleg buit
- **THEN** la importació l'accepta sense errors i reprodueix les mateixes cançons

#### Scenario: Cap cançó
- **WHEN** la llista filtrada és buida
- **THEN** no es descarrega res i es mostra un missatge que no hi ha res a exportar
