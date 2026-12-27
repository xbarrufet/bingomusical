# Tasks

## 1. Cache i client LRCLIB

- [x] 1.1 Crear la migració `song_lyrics` (clau, `synced_lrc`, `plain`, `status`, `fetched_at`) i verificar que s'aplica sense errors a Supabase
- [x] 1.2 Implementar el client LRCLIB (`get` per durada, `search` com a *fallback*, *timeout*) i verificar-ho amb un test que cobreixi trobada, text pla, instrumental i no trobada
- [x] 1.3 Implementar el servei de cache (llegir, desar, cache negatiu) i verificar amb un test que una segona crida no consulta LRCLIB
- [x] 1.4 Propagar `duration_ms` des de les pistes de Spotify i verificar que arriba al servei de lletres
- [x] 1.5 Documentar a README que LRCLIB no necessita clau i que `LCRLIB_APPLICATION_KEY` no s'utilitza, i verificar que el README ho reflecteix

## 2. Precàrrega i comptador

- [x] 2.1 Implementar `POST /api/games/:id/lyrics/prefetch` per lots amb `{ done, total, found, missing }`, amb càrrega de la playlist de Spotify si és buida, i verificar amb un test de lots, tot processat, error d'una cançó i mode `off`
- [x] 2.2 Afegir la barra de progrés al pas 3 del wizard amb comptador, temps restant estimat i cançons sense lletra, i verificar que "Inici Partida" no es bloqueja
- [x] 2.3 Afegir estils per a mòbil (≤760px) i verificar que no hi ha scroll horitzontal
- [x] 2.4 Fer la càrrega puntual en paral·lel al `playSpotifySong` dins de `draw` i verificar que una fallada de LRCLIB no impedeix la jugada

## 3. Configuració i visibilitat

- [x] 3.1 Afegir `lyrics` (`off`/`after-reveal`/`always`) a defaults, normalització i validació de `games-catalog.js` i verificar amb tests de valor per defecte, partida antiga i valor invàlid
- [x] 3.2 Afegir el selector al wizard i verificar que el valor es desa a `game_config`
- [x] 3.3 Implementar `GET /api/games/:id/lyrics` amb la política de visibilitat al servidor i verificar amb un test per cada mode i estat de revelació

## 4. Temps de reproducció i TV

- [x] 4.1 Desar `playback` (`startedAt`, temps en pausa) en `draw`, `pause` i `resume`, i verificar amb un test que el temps no avança en pausa
- [x] 4.2 Afegir la lectura de `progress_ms` a la integració de Spotify i la correcció periòdica del rellotge, i verificar que si falla continua amb el rellotge propi
- [x] 4.3 Implementar la vista de lletra a la TV amb resaltat de la línia activa i interpolació local, i verificar manualment amb una cançó real
- [x] 4.4 Afegir el decalatge manual ±0,5 s a l'administració i verificar que la TV l'aplica
- [x] 4.5 Verificar el cas complet: precàrrega, partida en mode `after-reveal` i `always`, pausa i represa, i cançó sense lletra
