# Design

## Context

El catàleg BSO té `POST` (409 si el `spotify_id` existeix) i `PATCH`, però les dades de TMDB només hi arriben via JSON preparat externament. No hi ha client de TMDB ni clau. `getSpotifyTrack` (organitzador amb token propi) retorna títol, artista, durada, imatge i any, però no àlbum ni popularitat, i només accepta l'ID net.

## Decisions

1. **Servidor intermediari.** Tres operacions d'organitzador sota `/api/hitster/soundtracks`: `GET lookup?spotify=` (cançó de Spotify + entrada existent), `GET tmdb/search?query=` (candidats) i `GET tmdb/details?type=&id=` (esborrany normalitzat). Desar reutilitza `POST` i `PATCH :id` existents; el frontend tria segons `existing.id`.
2. **Clau de TMDB a l'entorn** (`TMDB_API_KEY`), llegida en el moment de la crida. Sense clau: error 503 `tmdb_not_configured`. Alternativa descartada: clau per organitzador xifrada com la de Spotify (massa feina per un sol organitzador).
3. **Consulta per defecte** = àlbum sense sufixos («Original Motion Picture Soundtrack», «Original Soundtrack», «Music from...», «(Deluxe)»...) i, si queda buit, el títol de la cançó. La normalització viu en una funció pura i testejable. El text de l'usuari substitueix la consulta.
4. **Cerca** amb `/search/multi` filtrant `media_type` a `movie` i `tv`.
5. **Detalls**: dues crides amb `language=en-US` i `es-ES` (títol i títol localitzat; `localized_title` nul si coincideix). Pel·lícula: director(s) dels crèdits (`job = Director`). Sèrie: `created_by`. Repartiment: primers 5 de `cast` amb `{ actor, personaje }`, el mateix format que les dades actuals. `tmdb_id` i `tmdb_type` es desen.
6. **Spotify**: parser pur d'ID/URI/URL de cançó i una variant de `getSpotifyTrack` que també retorna `albumTitle` i `popularity` (sense canviar el contracte que fa servir Karaoke).
7. **Actualització**: sobreescriu les dades de TMDB i les de Spotify (`track_title`, `album_title`, `popularity`) però manté `id`, `is_active` i `spotify_id`.
8. **UI**: modal amb passos (codi, existent, cerca/refinar, selecció, confirmació). Els camps de la confirmació són editables abans de desar. L'import JSON es manté al panell esquerre.
9. **Proves**: TMDB i Spotify es simulen (`fetch` injectat o substituït); cap crida real. L'autenticació dels tests segueix el patró de `register` local.

## Risks

- Àlbums sense sufixos coneguts o compilacions donaran resultats dolents: per això hi ha selecció i refinament manual.
- Límit i disponibilitat de TMDB: errors clars i cap desat parcial.
- Spotify pot canviar camps o limitar l'API; l'abast es limita a una cançó per ID.
