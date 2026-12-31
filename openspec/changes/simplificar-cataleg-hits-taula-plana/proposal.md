# Proposal

## Why

Només Hitster Custom queda en marxa i la idea és mantenir-lo. El concepte de «bloc» musical només el feia servir Hitster musical, que s'elimina. La taula `hitster_music_blocks` (i `block_id` a les cançons) és ara complexitat sense ús: Custom ja desa i cerca per `spotify_id`, amb un bloc fix `Custom` i una cerca de reserva a «tots els altres blocs». Aplanem el catàleg a una única taula de Hits.

## What Changes

- **BREAKING** Eliminar el joc **Hitster musical** (`hitster-music`): tipus de joc, selector de bloc al wizard, camí de creació, rondes i vistes específiques.
- **BREAKING** Eliminar la taula `hitster_music_blocks` i la columna `block_id` de `hitster_music_tracks`; la unicitat passa a ser només `spotify_id`. La taula de cançons es manté amb el mateix nom.
- Migrar totes les dades existents a la taula plana, tant a **Supabase** com a **SQLite local**, resolent duplicats de `spotify_id` amb prioritat per la cançó confirmada manualment.
- Simplificar la cerca de Custom: una sola consulta per `spotify_id` (confirmada primer, la resta com a referència) en comptes del recorregut per blocs.
- Eliminar els endpoints de blocs (`GET/PATCH /api/hitster/music/blocks`) i el filtre `blockId`.
- Adaptar la importació a un array pla de cançons (sense `Hitster_bloque`); la importació es revisitarà més endavant.
- Pantalla `/settings/music` com a taula plana de Hits (cerca i estat, sense selector de bloc), amb botó d'**exportar JSON** al costat del d'importar, en el mateix format que l'import.
- Mantenir còpies `_legacy` de les taules originals durant la migració per poder fer rollback.

## Capabilities

### New Capabilities

- `hitster-hits-catalog`: catàleg pla de cançons de Hits (taula única), cerca per `spotify_id`, importació i exportació JSON, migració des del model per blocs.

### Modified Capabilities

<!-- Les specs de Hitster musical i Custom encara viuen als canvis no arxivats afegir-hitster-musical, afegir-hitster-custom i validar-dades-hitster-custom; no hi ha spec principal a modificar. Vegeu design.md. -->

## Impact

- Backend: `server/db/hitster-music.js`, `server/db/sqlite.js`, `server/state.js`, `server/routes/hitster-music.js`, `server/services/hitster-music-service.js`, `server/games-catalog.js`, `server/services/hitster/{game,rounds}.js`, `server/services/game-service.js`, `server/services/game-support.js`.
- Frontend: `public/js/admin/{wizard,hitster-admin,settings}.js`, i referències a `hitster-music` a `host.js`, `screen.js` i `card.js`.
- Base de dades: nova migració Supabase i nova migració SQLite numerada.
- Tests i docs: els tres tests de catàleg musical, `docs/tecnic.md` i `README.md`.
- Relació amb `exportar-json-bso-i-hits`: la part d'export de Hits passa a aquest canvi; aquell queda només per a BSO.
