# Tasks

## 1. Spotify

- [x] 1.1 Afegir un parser d'ID/URI/URL de cançó de Spotify i tests amb formats vàlids i invàlids
- [x] 1.2 Retornar `albumTitle` i `popularity` en una variant de `getSpotifyTrack` sense trencar l'ús a Karaoke; verificar els tests existents de karaoke

## 2. TMDB

- [x] 2.1 Crear el client TMDB (`TMDB_API_KEY`, error 503 si falta) amb cerca multi, detalls i crèdits en `en-US` i `es-ES`
- [x] 2.2 Funció pura de neteja de l'àlbum per generar la consulta i tests amb sufixos habituals
- [x] 2.3 Funció que construeix l'esborrany normalitzat (tipus, títol, títol localitzat, any, directors o creadors, 5 actors amb personatge, `tmdb_id`, `tmdb_type`) i tests amb respostes simulades de pel·lícula i sèrie

## 3. API

- [x] 3.1 `GET /api/hitster/soundtracks/lookup` (cançó de Spotify i entrada existent); verificar 200, 400, 404 i 401
- [x] 3.2 `GET /api/hitster/soundtracks/tmdb/search` i `GET .../tmdb/details`; verificar errors de TMDB no configurat i no disponible
- [x] 3.3 Test d'integració de l'alta guiada: nova, actualització d'existent sense duplicats i conservació d'`is_active`

## 4. Frontend

- [x] 4.1 Botó «+» i modal amb els passos de codi, entrada existent, cerca amb refinament, selecció i confirmació editable a la vista BSO de `public/js/admin/settings.js`, amb estils del modal
- [x] 4.2 Gestionar errors (Spotify no connectat, TMDB no configurat, sense resultats) i refrescar la llista en desar; verificar manualment amb una cançó nova, una existent, una sèrie i una cerca sense resultats

## 5. Documentació i revisió

- [x] 5.1 Documentar `TMDB_API_KEY` a `.env.example` i `docs/tecnic.md`, i els nous endpoints
- [x] 5.2 Executar lint/prettier i `openspec validate importar-bso-per-spotify-tmdb`
