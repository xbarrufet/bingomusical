# Proposal

## Why

El mode local (`BINGO_MODE=local`: usuaris propis, SQLite, credencials de Spotify locals, Docker) no el fa servir ningú, però duplica la superfície de codi: una segona capa d'autenticació, un magatzem SQLite amb migracions, una segona implementació de credencials i de sessions de TV, un segon front d'entrada i una matriu doble de tests i CI. Mantenir-lo encareix cada canvi (p. ex. cada migració de catàleg s'ha de fer a Supabase i a SQLite) sense cap usuari que se'n beneficiï.

## What Changes

- **BREAKING**: s'elimina el mode local i, amb ell, l'arrencada sense Supabase per a desenvolupament: per fer servir l'app cal un projecte Supabase (pot ser de desenvolupament). `BINGO_MODE` i l'àlies `simple` deixen d'existir.
- S'eliminen el login/registre propi (`POST /api/auth/register|login|logout`, `BINGO_ALLOW_SIGNUP`), les sessions i els usuaris locals.
- S'elimina el magatzem SQLite (`server/db/sqlite.js`, `BINGO_SQLITE_PATH`, `node:sqlite`) i tota la persistència local de partides, lletres, sessions de TV i catàleg de Hits.
- S'eliminen les credencials de Spotify locals i la generació automàtica de `data/secrets.json`: `SPOTIFY_TOKEN_ENCRYPTION_KEY` i `SPOTIFY_STATE_SECRET` són sempre obligatòries.
- S'elimina el front del mode local (`public/js/modes/local.js`, flag `isLocalMode`); `/admin-home.js` serveix sempre el de Supabase.
- S'elimina `GET /api/mode` i `server/mode.js`.
- S'elimina el `Dockerfile` i la documentació d'allotjament propi; `@supabase/supabase-js` passa a dependència normal.
- **Es manté** el fallback en memòria quan Supabase no està configurat (Maps de `state.js`, amb `BINGO_TEST_AUTH_BYPASS`): és el que fan servir els tests. La implementació "local" de repositoris es reanomena a `repositories-memory` perquè ja no vol dir "mode local".
- Tests: s'eliminen els exclusius del mode local; els ~22 amb `only-mode('local')` passen a executar-se sense `BINGO_MODE`. El CI passa de matriu de dos jobs a un de sol.

Fora d'abast: canviar el model de dades de Supabase, el login amb Google o correu, o la cache en memòria de partides.

## Capabilities

### New Capabilities

Cap.

### Modified Capabilities

- `local-accounts`: s'eliminen tots els requisits (la capacitat desapareix).
- `operating-modes`: s'eliminen tots els requisits (selecció de mode, `/api/mode`, SQLite, credencials i pantalla d'inici locals, allotjament propi); només queda el mode Supabase.
- `game-lifecycle`: «Persistència de l'estat» deixa de parlar de SQLite i del mode simple.
- `hitster-hits-catalog`: «Migració de les dades existents» deixa de cobrir SQLite.
- `domain-event-logging`: «Esdeveniments d'autenticació» perd `auth.register|login|login_failed|login_blocked|logout` (només existien al mode local).

## Impact

- **Codi eliminat**: `server/auth/local-auth.js`, `server/db/sqlite.js`, `server/spotify/credentials-local.js`, `server/mode.js`, `public/js/modes/local.js`, rutes d'auth locals i la rama local de `server/spotify/secrets.js`.
- **Codi retocat**: costures `organizer-auth.js`, `credentials.js`, `tv-sessions.js`, `repositories.js`; `repositories-local.js` (→ `repositories-memory.js`), `tv-sessions-local.js`, `db/hitster-hits.js`, `db/supabase.js`, `http.js`, `player/mobile.js`.
- **Tests**: es retiren `local-accounts`, `local-mode`, `local-persistence`, `sqlite-store`, `mode` i `hitster-hits-migration`; es retoquen ~22 tests i `scripts/helpers/only-mode.js`.
- **Infra i docs**: `Dockerfile`, `.dockerignore`, `.gitguardian.yaml`, `.env.example`, `package.json` (scripts `test:local`, `test:sqlite`, `test:local-*`), `.github/workflows/ci.yml`, `README.md`, `docs/funcional.md`, `docs/tecnic.md`.
- **Dades**: qualsevol `data/bingo.sqlite` existent queda orfe (sense migració); no afecta Supabase.
