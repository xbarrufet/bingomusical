# Proposal

## Why

A `/settings/music` el catàleg de Hits només permet importar, exportar i activar/desactivar cançons. Si una dada és incorrecta (títol, artista, tipus, any), l'única manera de corregir-la és tocar la base de dades o reimportar, i la reimportació es rebutja per `spotify_id` duplicat. L'organitzador necessita corregir les dades directament des de Settings.

## What Changes

- Afegir un botó «Editar» a cada fila de la taula de Hits que obre un formulari amb els camps `track_title`, `artist_name`, `artist_type`, `release_year` i `is_active`.
- Ampliar `PATCH /api/hitster/music/tracks/:id`: a més de `isActive`, accepta els camps editables (actualització parcial) amb la mateixa validació que la importació.
- `spotify_id` no és editable (és la clau d'identitat); per canviar-lo cal crear una cançó nova.
- Una cançó editada manualment passa a estar confirmada (`manual_review = true`, `source_status = 'confirmed'`, `source = 'manual-edit'`), de manera que Hitster Custom la prioritza.
- Persistència a Supabase i a SQLite local.
- Catàleg BSO (`/settings`): el botó «Editar» de cada fila converteix la fila en editable (cançó, títol, títol localitzat, any, actiu) amb Guardar/Cancel·lar, i substitueix l'editor JSON per fila. Reutilitza el `PATCH /api/hitster/soundtracks/:id` parcial existent; la importació continua sent per JSON.

## Capabilities

### New Capabilities

### Modified Capabilities

- `hitster-hits-catalog`: afegeix l'edició de cançons des de Settings i l'actualització parcial per l'API.
- `hitster-soundtrack-catalog`: afegeix l'edició en línia d'entrades BSO des de Settings.

## Impact

- Backend: `server/routes/hitster-music.js`, `server/db/hitster-music.js` (nou `updateTrack`), `server/services/hitster-music-service.js` (validació parcial).
- Frontend: `public/js/admin/settings.js` (`settingsMusicView`), estils mínims.
- Tests: `scripts/hitster-music-catalog-test.js`.
- Sense canvis d'esquema de base de dades ni d'API per a BSO (el PATCH parcial ja existia).
- Estils: `public/style-refinements.css` (taula de Settings compacta, accions visibles, fila editable).
- Test BSO: `scripts/hitster-soundtracks-test.js`.
