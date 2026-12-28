# Proposal

## Why

Es vol mantenir dues versions de l'aplicació: aquest repo privat (Supabase, login, Vercel) i un repo públic autoallotjable (sense base de dades, sense login, configuració Spotify per variables d'entorn, desplegament propi). El públic serà l'*upstream* del privat. Perquè cada millora del nucli (jocs, cartrons, lletres, pantalla TV, jugadors) arribi al privat amb un `git merge` sense conflictes, cal que tot el que és específic de cada versió visqui en pocs fitxers aïllats. Avui està barrejat amb la lògica de joc.

## What Changes

- Crear costures explícites perquè només aquests mòduls siguin substituïbles entre versions:
  - **Auth de l'organitzador**: una sola interfície (`requireOrganizer`/`authenticateOrganizer`) en un mòdul propi.
  - **Persistència de partides**: `repositories.js` ja és la costura; hi falta moure-hi la cache de lletres, que ara parla directament amb Supabase des de `lyrics.js`.
  - **Credencials i connexió de Spotify**: separar la crida a l'API de Spotify (compartida) de on es guarden les credencials i el refresh token (substituïble).
- Treure de `routes/games.js` les regles de joc (crear, entrar, extreure, marcar, revelar) cap a un servei compartit, i deixar les rutes com a capa HTTP prima.
- Fer que `games-catalog.js` sigui el registre de jocs, de manera que un joc nou sigui un mòdul propi i no `if (gameType === ...)` a les rutes.
- Separar de `public/app.js` el bloc home/login/credencials de Spotify (substituïble) de la resta de vistes (compartides).
- Executar els tests existents abans i després per assegurar que el comportament no canvia.

No s'elimina ni s'afegeix cap funcionalitat: **cap canvi de comportament**.

## Capabilities

### New Capabilities
Cap.

### Modified Capabilities
Cap. És un refactor intern; per això el change té `skip_specs: true`.

## Impact

- Codi: `server/routes/games.js`, `server/spotify.js`, `server/lyrics.js`, `server/db/*`, `server/auth/*`, `server/games-catalog.js`, `public/app.js` i nous mòduls resultants.
- Tests: s'executen els `scripts/*-test.js` existents; cal ajustar els que mocken `server/db/supabase` si canvia la ubicació.
- Sense canvis a l'API HTTP, a la base de dades ni a les dependències.
- Fora d'abast: eliminar Supabase, crear el repo públic, versió simple, `filter-repo` de l'historial.
