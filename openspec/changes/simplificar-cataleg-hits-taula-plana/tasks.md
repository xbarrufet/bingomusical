# Tasks

## 1. Migració de dades (SQLite i Supabase)

- [x] 1.1 Afegir una nova migració numerada a `server/db/sqlite.js` que renombra a `_legacy`, recrea `hitster_music_tracks` sense `block_id` amb `UNIQUE(spotify_id)` i copia amb la regla de duplicats; verificar amb un test que parteix d'una base v2 amb duplicats entre blocs (confirmada, recent, antiga) i comprova recompte, fila guanyadora i taules `_legacy`
- [x] 1.2 Verificar la idempotència SQLite: reobrir una base ja migrada no canvia dades ni `user_version` addicional (test)
- [x] 1.3 Crear `supabase/migrations/2026123100xx_hitster_hits_flat.sql` (renom a `_legacy`, taula nova amb `unique(spotify_id)`, índexs, RLS, trigger, `distinct on` amb prioritat de confirmada, verificació de recompte amb `raise exception`); verificar en una base Supabase de proves amb dades duplicades i confirmades
- [x] 1.4 Documentar el procediment d'aplicació i rollback (còpia de `data/bingo.sqlite`, restauració des de `_legacy`) a `docs/tecnic.md`

## 2. Capa de dades i API

- [x] 2.1 Reescriure `server/db/hitster-music.js` sense blocs (`listTracks`, `findTrackBySpotifyId`, `upsertCustomTrack` per `spotify_id`, `importDocument` per array, `toggleTrack`) i treure `hitsterMusicBlocks` de `state.js` i de la càrrega SQLite; verificar amb tests de memòria/SQLite que Custom troba confirmades primer i referència després
- [x] 2.2 Adaptar `routes/hitster-music.js` i `hitster-music-service.js`: eliminar endpoints de blocs i `blockId`, importació d'array pla atòmica; verificar amb tests d'API (array vàlid, invàlid, duplicat 409, 401 sense sessió)
- [x] 2.3 Simplificar `rounds.js` (una sola cerca per `spotify_id`) i verificar que Custom manté el comportament de confirmades/referència

## 3. Retirada de Hitster musical

- [x] 3.1 Eliminar `hitster-music` de `games-catalog.js`, `createHitsterGame` (branca `music`), `game-support.js`, `game-service.js`, `game.js` i `repositories-common.js`; verificar que crear `hitster-music` falla amb tipus no disponible
- [x] 3.2 Netejar wizard, `hitster-admin.js`, `host.js`, `screen.js` i `card.js` (selector de bloc, variant i recaps); verificar manualment que el wizard només mostra BSO i Hits
- [x] 3.3 Verificar que una partida `hitster-music` ja desada no trenca la càrrega ni el llistat en mode local ni Supabase (afegir test o corregir si falla)

## 4. Pantalla de Hits i export

- [ ] 4.1 Convertir `/settings/music` en taula plana (cerca i estat, sense selector de bloc) amb text d'import adaptat; verificar visualment
- [ ] 4.2 Afegir el botó «Exportar JSON» al costat de l'import, amb helper de descàrrega i llista filtrada, buida → missatge sense descàrrega; verificar la descàrrega i la reimportació en un catàleg buit
- [x] 4.3 Aplanar o adaptar els JSON de `tools/catalog-prep/` al nou format d'importació; verificar important un d'ells

## 5. Tests i documentació

- [x] 5.1 Reescriure o eliminar `hitster-music-catalog-test.js`, `hitster-cross-block-lookup-test.js` i `hitster-music-test.js` i els scripts de `package.json`; verificar que la suite passa
- [x] 5.2 Actualitzar `docs/tecnic.md` (esquema, tipus de joc) i `README.md`; verificar que ja no esmenten blocs ni `hitster-music`
- [ ] 5.3 Revisió final: lint/prettier i prova de punta a punta (importar, jugar Custom, confirmar, reimportar export)

## Workflow follow-up

- Arxivar `afegir-hitster-custom`, `validar-dades-hitster-custom` i `afegir-hitster-musical` abans o juntament amb aquest canvi.
- Un canvi posterior eliminarà les taules `_legacy`.
