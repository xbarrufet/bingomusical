## MODIFIED Requirements

### Requirement: Migració de les dades existents
La migració SHALL conservar totes les cançons existents a la taula plana de Supabase i resoldre els duplicats de `spotify_id` quedant-se amb una única fila.

#### Scenario: Duplicat entre blocs
- **WHEN** un mateix `spotify_id` existia en més d'un bloc
- **THEN** es conserva la fila confirmada manualment; si cap ho està, es conserva la d'actualització més recent

#### Scenario: Sense pèrdua
- **WHEN** acaba la migració
- **THEN** el nombre de cançons és igual al nombre de `spotify_id` distints d'abans i les dades originals romanen a taules `_legacy` per a rollback

#### Scenario: Migració repetida
- **WHEN** la migració s'aplica sobre una base ja migrada
- **THEN** no modifica cap dada ni falla
