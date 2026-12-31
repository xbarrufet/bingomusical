# Spec Delta

## ADDED Requirements

### Requirement: Exportació JSON del catàleg BSO
La pantalla de catàleg BSO SHALL oferir un botó d'exportació al costat del botó d'importació que descarregui un fitxer JSON amb un array d'entrades en el format normalitzat que accepta la importació per lots.

#### Scenario: Exportació amb filtres
- **WHEN** l'organitzador prem «Exportar JSON» amb una cerca, un tipus o un estat actius
- **THEN** es descarrega un fitxer `.json` amb només les entrades que coincideixen amb els filtres, cadascuna amb `media_type`, `spotify_id`, `spotify_type`, `track_title`, `album_title`, `popularity`, `title`, `localized_title`, `release_year`, `directors`, `cast`, `tmdb_id`, `tmdb_type` i `wikidata_id`

#### Scenario: Reimportació
- **WHEN** el fitxer exportat s'envia a la importació per lots
- **THEN** la importació l'accepta sense errors de validació

#### Scenario: Cap entrada
- **WHEN** la llista filtrada és buida
- **THEN** no es descarrega cap fitxer i es mostra un missatge que indica que no hi ha res a exportar
