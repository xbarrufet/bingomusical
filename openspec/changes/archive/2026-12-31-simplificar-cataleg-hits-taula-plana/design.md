# Design

## Context

Estat actual: `hitster_music_blocks` 1──N `hitster_music_tracks` (FK `block_id`, unicitat `(block_id, spotify_id)`), a Supabase i a SQLite (migració numerada n.º 2, `PRAGMA user_version`). Hitster Custom desa les cançons confirmades al bloc fix `Custom` (`upsertCustomTrack`) i, si no hi ha dada confirmada, busca el `spotify_id` a tots els altres blocs (`findTrackBySpotifyId` amb `allBlocks`/`excludeBlockName`, vegeu `rounds.js`). El mode memòria/local manté els blocs a `state.js` (`hitsterMusicBlocks`) com a cache sobre SQLite.

Les specs de Custom i Hitster musical encara són als canvis no arxivats `afegir-hitster-custom`, `validar-dades-hitster-custom` i `afegir-hitster-musical`, per això aquest canvi crea una capacitat nova en lloc de modificar-ne una de principal. Recomanació: arxivar aquells canvis abans d'aplicar aquest.

## Goals / Non-Goals

**Goals:**
- Taula única de cançons per `spotify_id`, sense pèrdua de dades i amb rollback possible.
- Mateixa lògica en Supabase i SQLite, amb la migració idempotent.

**Non-Goals:**
- Redissenyar la importació (es revisitarà; aquí només s'adapta a array pla).
- Canviar la mecànica de Hitster Custom ni Hitster BSO.
- Renombrar la taula `hitster_music_tracks`.

## Decisions

- **Mantenir el nom `hitster_music_tracks`**: menys canvis a codi, specs i tests; el concepte de «bloc» és el que desapareix. Alternativa (renombrar a `hitster_hits`) descartada per cost sense benefici funcional.
- **Regla de duplicats**: per cada `spotify_id`, guanya (1) `manual_review = true AND source_status = 'confirmed'`, (2) la `updated_at` més recent, (3) la `created_at` més antiga com a desempat determinista. Les files perdedores no es perden: queden a `_legacy`.
- **Tauletes `_legacy` com a rollback**: la migració renomena les taules originals a `hitster_music_blocks_legacy` i `hitster_music_tracks_legacy`, crea la nova taula i hi copia les guanyadores. Una migració posterior (fora d'aquest canvi) les eliminarà quan es validi. Alternativa (`DROP` directe) descartada: irreversible.
- **Supabase** (`supabase/migrations/2026123100xx_hitster_hits_flat.sql`), en una sola transacció i idempotent (`if exists`/comprovació de `block_id`):
  1. Renombrar taules a `_legacy` (i els seus índexs/triggers/constraints en conflicte).
  2. Crear `hitster_music_tracks` sense `block_id`, amb `unique (spotify_id)`, els checks existents, índexs `is_active` i `release_year`, RLS activada i trigger `set_updated_at`.
  3. `insert ... select distinct on (spotify_id) ... order by spotify_id, (manual_review is true and source_status = 'confirmed') desc, updated_at desc, created_at asc`.
  4. Verificar recompte: `count(*)` nou = `count(distinct spotify_id)` legacy; si no coincideix, fer `raise exception` perquè la transacció faci rollback.
- **SQLite** (nova entrada a `MIGRATIONS` a `sqlite.js`, mai es modifica la n.º 2): SQLite no pot treure `block_id`/constraints amb `ALTER`, així que es reconstrueix la taula en la mateixa transacció que ja envolta cada migració: renombrar a `_legacy`, `CREATE TABLE` nova amb `UNIQUE(spotify_id)`, `INSERT ... SELECT` amb la mateixa regla (finestra `ROW_NUMBER() OVER (PARTITION BY spotify_id ORDER BY ...)` i `rn = 1`), comprovar recompte. Idempotència garantida per `PRAGMA user_version`. Abans d'aplicar-la en un entorn real es recomana copiar `data/bingo.sqlite`.
- **Capa de dades**: `db/hitster-music.js` perd `listBlocks`, `getBlock`, `toggleBlock`, `persistLocalBlock` i la lògica de blocs; `findTrackBySpotifyId(spotifyId, { confirmedOnly })` fa una sola consulta; `upsertCustomTrack` fa upsert per `spotify_id` (`onConflict: 'spotify_id'`) i marca `manual_review`/`confirmed`, pisant la fila de referència. `state.js` perd `hitsterMusicBlocks`; el càrrec inicial des de SQLite només llegeix cançons.
- **Retirada de `hitster-music`**: es treu del catàleg de jocs (`games-catalog.js`), de `createHitsterGame` (la branca `music`), `isHitsterMusic`, i del wizard/vistes. Es conserva `hitsterMusicQuestion/Expected/AnswerCorrect`, que també fan servir les rondes de Custom (es renombraran només si és barat). Una petició de crear `hitster-music` falla perquè el tipus ja no existeix.
- **Partides `hitster-music` desades**: no s'esborren. Cal comprovar que carregar-les (Supabase i SQLite) i llistar-les no peta per un tipus desconegut; si peta, es filtren o es mostren com a no disponibles. No es migren a Custom.
- **API/UI**: `GET /api/hitster/music/tracks` (sense `blockId`), `POST /import` amb array, `PATCH /tracks/:id` per activar/desactivar. `/settings/music` passa a taula plana amb cerca i estat. Export 100 % al client (Blob + `<a download>`), com a `exportar-json-bso-i-hits`: sempre sobre la llista filtrada; nom `hits-YYYY-MM-DD.json`.
- **Format d'import/export**: array de `{ spotify_id, cancion, nombre, tipo, anio_publicacion }`. No s'accepta `Hitster_bloque`. Els JSON de `tools/catalog-prep/` caldrà aplanar-los o passar-los pel script d'importació; es revisitarà amb la importació.

## Risks / Trade-offs

- [Finestra entre migració i desplegament: el codi vell espera `block_id`] → aplicar migració i desplegament junts, amb una finestra curta de manteniment; el codi nou és incompatible amb l'esquema vell i viceversa.
- [Dades de referència es pisen en confirmar] → és el comportament demanat; la fila original queda a `_legacy`.
- [Pèrdua de cançons duplicades entre blocs amb dades diferents] → regla determinista documentada, files perdedores a `_legacy`, recompte verificat.
- [Partides `hitster-music` antigues] → tasca explícita de verificació de càrrega i llistat.
- [Migració Supabase no es pot provar localment igual que SQLite] → provar-la en una base Supabase de proves/branca abans de producció, amb dades duplicades i confirmades.
- [`_legacy` ocupen espai i queden orfes] → neteja en un canvi posterior un cop validat.

## Open Questions

- Importació: en conflicte de `spotify_id`, es mantindrà el rebuig (409) o es passarà a upsert que no sobreescrigui confirmades? Es decidirà quan es revisiti la importació; aquí es manté el rebuig atòmic.
