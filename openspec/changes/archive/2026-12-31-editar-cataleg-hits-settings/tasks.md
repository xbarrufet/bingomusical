# Tasks

## 1. Backend

- [x] 1.1 Afegir `normalizePatch` a `server/services/hitster-music-service.js` (valida només els camps presents, rebutja `spotify_id`); verificar amb tests unitaris de valors vàlids i invàlids
- [x] 1.2 Afegir `updateTrack(id, patch)` a `server/db/hitster-music.js` (Supabase, memòria i SQLite) amb confirmació implícita en edicions de dades; fer que `toggleTrack` la reutilitzi; verificar que retorna `null` si l'id no existeix
- [x] 1.3 Ampliar el PATCH de `server/routes/hitster-music.js` perquè accepti camps parcials i `isActive`; verificar 200, 400 (invàlid / `spotify_id`), 404 i 401

## 2. Frontend

- [x] 2.1 Afegir botó «Editar» per fila i formulari d'edició (títol, artista, tipus, any, actiu) a `settingsMusicView` de `public/js/admin/settings.js`, amb Desar/Cancel·lar i errors del servidor visibles; verificar manualment a Hits i BSO
- [x] 2.2 Refrescar la llista en desar i mantenir cerca i filtre actius

## 2b. Frontend BSO

- [x] 2b.1 Fila editable (cançó, títol, títol localitzat, any, actiu) amb Guardar/Cancel·lar i errors visibles a la vista BSO de `public/js/admin/settings.js`, via PATCH parcial
- [x] 2b.2 Retirar l'editor JSON per fila de BSO (el JSON queda només per importar)
- [x] 2b.3 Ajustar el CSS de la taula de Settings perquè les accions es vegin i les files en edició es distingeixin
- [x] 2b.4 Ampliar `scripts/hitster-soundtracks-test.js` amb PATCH parcial (incloent valors nuls i validació) i autenticar-lo com a `hitster-music-catalog-test.js`

## 3. Proves i revisió

- [x] 3.1 Ampliar `scripts/hitster-music-catalog-test.js` amb edició parcial, confirmació implícita, validació i persistència local
- [x] 3.2 Executar lint/prettier i `openspec validate editar-cataleg-hits-settings`
