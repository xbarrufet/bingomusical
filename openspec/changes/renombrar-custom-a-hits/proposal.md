# Proposal

## Why

El joc que es va crear com a «Hitster Custom» es presenta ja com a «Hits» (etiqueta del wizard, consola d'administració, catàleg), però per sota manté tres noms: `hitster-custom` (tipus de joc i codi), `hitster-music` (mòdul, taula, API i tests, per un joc «Hitster musical» ja retirat) i «Custom» als textos i a les specs. Aquesta barreja fa confús el codi i les specs, i és el pas previ a afegir-hi funcionalitat nova (lletra, revelat unificat). Es fixa un únic nom, **Hitster Hits**, i s'eliminen els restos de Hitster Music.

## What Changes

- **BREAKING (dades):** el tipus de joc `hitster-custom` passa a `hitster-hits`. Les partides ja desades es migren (Supabase: migració SQL; SQLite local: migració de versió de l'esquema). Durant la finestra de desplegament el servidor llegeix `hitster-custom` com `hitster-hits`.
- **BREAKING (API):** `GET /api/hitster/music/tracks`, `POST /api/hitster/music/import` i `PATCH /api/hitster/music/tracks/:id` passen a `/api/hitster/hits/...`. No es manté l'alias antic (només el consumeix la pantalla de Settings).
- **BREAKING (BD):** la taula `hitster_music_tracks` passa a `hitster_hits_tracks`, amb els seus índexs i el seu disparador. Les taules `_legacy` no es toquen.
- La pantalla `/settings/music` passa a `/settings/hits`; l'adreça antiga redirigeix.
- **BREAKING (UI):** el text visible «Hitster Custom» passa a «Hitster Hits» (resum del wizard, missatges d'error, consola).
- Renombrat del codi: `server/db/hitster-music.js`, `services/hitster-music-service.js`, `routes/hitster-music.js`, `services/hitster/custom-review.js`, `isHitsterCustom`, `createHitsterCustomGame`, `editHitsterCustomData`/`confirmHitsterCustomData`, `hitsterMusic*` de `questions.js`, l'estat `hitsterMusicTracks`, els ids i classes CSS `hitster-custom-*`, els scripts de `package.json` i els tests (`hitster-custom-test`, `hitster-music-*-test`).
- Restos de Hitster Music: es treu `hitster-music` de `lyricsMode`. El valor persistit `kind: 'music'` de les rondes **no** es canvia (descriu el tipus de pregunta, no el joc; vegeu `design.md`).
- Es fa un `openspec archive --skip-specs` del change `afegir-hitster-musical`, ja complet i sobre un joc retirat, sense crear specs principals.
- **Fora d'abast:** canviar el model de rondes, el revelat i la lletra de Hitster (changes següents); eliminar les taules `_legacy`; canviar el nom de MusicBrainz a les eines i fixtures (és una font de dades externa); tocar els changes complets sense arxivar que esmenten `hitster-custom` (els seus deltes són historial).

## Capabilities

### New Capabilities

Cap.

### Modified Capabilities

- `hitster-hits-catalog`: el joc es diu Hitster Hits; noves rutes `/settings/hits` i `/api/hitster/hits/...`; el tipus de joc és `hitster-hits` i les partides desades amb el valor anterior continuen funcionant; reformulació de la retirada de Hitster musical.

## Impact

- Backend: `server/games-catalog.js`, `game.js`, `routes/games.js`, `routes/hitster-music.js` (renombrada), `api.js`, `state.js`, `db/hitster-music.js` (renombrat), `db/sqlite.js`, `db/repositories-common.js`, `db/repositories-supabase.js`, `services/game-service.js`, `game-support.js`, `hitster/*`, `hitster-music-service.js` (renombrat), `lyrics/lyrics.js`.
- Frontend: `public/js/main.js`, `admin/settings.js`, `admin/hitster-admin.js`, `admin/wizard/{state,step1,step2,step3}.js`, `style-refinements.css`.
- Base de dades: migració nova de Supabase (`game_type` i renombrat de taula); nova versió de l'esquema de SQLite.
- Tests: fitxers renombrats i ajustats; `scripts/fixtures` i `tools/catalog-prep` no canvien.
- Documentació: `README.md`, `docs/funcional.md` i `docs/tecnic.md`.
- Specs: `hitster-hits-catalog` per delta. A més, es corregeixen directament a la spec principal, perquè un delta no pot canviar-los: el `Purpose` de `hitster-hits-catalog` i el títol de l'escenari «Revisió de dades de Hitster Custom» de `domain-event-logging` (només el nom, sense canvi de comportament).
