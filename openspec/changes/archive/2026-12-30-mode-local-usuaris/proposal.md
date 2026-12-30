# Proposal

## Why

El mode simple és un organitzador únic sense login amb el Spotify configurat per variables d'entorn: no serveix per a més d'una persona i obliga a editar `.env`. Volem que es pugui treballar en local, sense Supabase, **sense perdre el que dona tenir una base de dades de suport**: usuaris registrats, partides pròpies i credencials de Spotify associades a cada usuari. Així hi ha dos modes simètrics (Supabase i Local) i es prepara el terreny per a un futur `temps-real-supabase`.

## What Changes

- Dos modes: `supabase` (Supabase com a BD; auth amb Google i amb correu/contrasenya, sense treure res) i `local` (SQLite com a BD; auth amb usuari/contrasenya propi). `simple` queda com a àlies temporal de `local` a `BINGO_MODE`.
- Nou sistema d'usuaris al mode local: registre, login, logout i «qui sóc», hash de contrasenya amb `crypto.scrypt`, sessions amb token opac (desat com a hash, amb caducitat) enviat com a Bearer, límit d'intents de login, longitud mínima de contrasenya.
- Alta oberta controlada per `BINGO_ALLOW_SIGNUP` (activada per defecte); sense administració d'usuaris ni invitacions.
- Les credencials de Spotify (Client ID/Secret i refresh token) passen a ser **per usuari i xifrades** també al mode local, amb el mateix formulari de credencials que ja existeix al mode supabase. La lògica comuna s'extreu i cada mode només aporta el seu magatzem (Supabase o SQLite).
- L'organitzador de cada partida és l'usuari que l'ha creat (`hostId`): llistats de partides obertes i control de partida per propietari, com al mode supabase.
- Frontend: nou `public/js/modes/local.js` (login/registre sense `supabase-js`) reutilitzant el modal de login i la guia de credencials de Spotify.
- Clau de xifratge i secret d'`state`: de l'entorn o, al mode local, generats i desats a `data/` amb permisos 0600 si falten.
- **BREAKING**: s'eliminen el mode d'organitzador únic sense login, `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `SPOTIFY_REDIRECT_URI` (com a credencials), `SPOTIFY_REFRESH_TOKEN` i el fitxer `spotify-token.json`. Qui usi el mode simple haurà de crear un usuari i introduir les credencials de Spotify des de la interfície.
- Sense canvis a les rutes de joc ni a l'API de partides.

## Capabilities

### New Capabilities
- `local-accounts`: comptes d'usuari del mode local (registre, login, sessions, alta oberta/tancada, protecció de contrasenyes i de la força bruta).

### Modified Capabilities
- `operating-modes`: els modes passen a ser `local` (amb àlies `simple`) i `supabase`; s'eliminen els requisits d'organitzador únic i de Spotify per entorn/fitxer; les credencials per usuari i l'aïllament s'apliquen a tots dos modes; pantalla d'inici i allotjament del mode local; SQLite també guarda usuaris i credencials.

## Impact

- Backend: `server/mode.js`, nou `server/auth/local-auth.js`, `server/db/sqlite.js` (migració 2: `users`, `sessions`, `spotify_credentials`, `spotify_connections`), `server/spotify/credentials-*.js` (extracció de la lògica comuna + `credentials-local`), `server/routes/auth.js`, `server/api.js`, `server/http.js`, costures de repositoris/TV/Karaoke; s'eliminen `simple-auth.js` i `credentials-simple.js`.
- Frontend: `public/js/modes/local.js` (nou), reutilització de components de `modes/supabase.js`; llistes d'assets dels service workers.
- Tests: s'adapten `simple-mode-test`, `auth-test` i els tests de Spotify; nous tests del mode local; mínim de tests a CI.
- Docs i desplegament: README, `docs/tecnic.md`, `docs/funcional.md`, `Dockerfile`, `.env.example`.
- Dependències: cap de nova (`crypto` i `node:sqlite`).
