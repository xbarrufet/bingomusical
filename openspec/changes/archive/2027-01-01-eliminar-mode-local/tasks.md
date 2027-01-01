# Tasks

## 1. Tests independents del mode

- [x] 1.1 Treure `require('./helpers/only-mode')('local')` i `process.env.BINGO_MODE = 'local'|'supabase'` dels ~30 tests que els tenen (fent servir `grep -ln "only-mode\|BINGO_MODE" scripts`); els que necessitin claus de Spotify les defineixen a l'entorn del propi test. Verificació: `npm run test:supabase-mode` (o el seu equivalent amb `BINGO_SQLITE_PATH` encara present) passa sencer.
- [x] 1.2 Eliminar `scripts/helpers/only-mode.js`. Verificació: `grep -rn only-mode scripts` no retorna res.

## 2. Eliminar el mode local al servidor

- [x] 2.1 Eliminar `server/auth/local-auth.js`, les rutes `register|login|logout` de `server/routes/auth.js` i fer que `server/auth/organizer-auth.js` reexporti `supabase-auth`. Verificació: `POST /api/auth/login` respon 404 i `GET /api/auth/me` funciona com en mode Supabase (`auth-test`).
- [x] 2.2 Eliminar `server/spotify/credentials-local.js`, fer que `credentials.js` reexporti `credentials-supabase` i simplificar `server/spotify/secrets.js` perquè `requiredKey` només llegeixi l'entorn (fora `localSecrets` i `data/secrets.json`). Verificació: `spotify-secrets-test` i `spotify-credentials-test` passen; sense `SPOTIFY_TOKEN_ENCRYPTION_KEY` el xifratge falla amb error explícit.
- [x] 2.3 Reanomenar `repositories-local.js` → `repositories-memory.js` i `tv-sessions-local.js` → `tv-sessions-memory.js` treient-ne el codi SQLite (`store`, `LyricsCache.clear` amb SQLite, càrrega i purga a l'arrencada); actualitzar `repositories.js`, `tv-sessions.js` i `scripts/repositories-exports-test.js`. Verificació: `repositories-exports-test`, `tv-sessions-test` i `smarttv-test` passen.
- [x] 2.4 Treure la persistència SQLite de `server/db/hitster-hits.js` (`sqlite`, `persistLocalTrack`) i eliminar `server/db/sqlite.js`. Verificació: `grep -rn "sqlite" server` no retorna res i `hitster-hits-catalog-test` passa.
- [x] 2.5 Eliminar `server/mode.js` i el seu ús: `server/db/supabase.js` crea el client si hi ha `SUPABASE_URL` i clau secreta; `server/http.js` serveix sempre `/js/modes/supabase.js` com a `/admin-home.js`; treure `GET /api/mode`. Verificació: `grep -rnE "isLocal|isSupabase|BINGO_MODE|require\('\.\./mode'\)" server` no retorna res i el servidor arrenca (`smoke-test`).

## 3. Front

- [x] 3.1 Eliminar `public/js/modes/local.js` i el flag `isLocalMode` (`public/js/main.js`, `public/js/modes/supabase.js`, `public/js/player/mobile.js`: `canScanQr` deixa de dependre-hi). Verificació: `frontend-modules-test` passa (actualitzant el fitxer de mode que valida) i el QR de la pantalla del jugador es comporta com en mode Supabase.

## 4. Tests exclusius i CI

- [x] 4.1 Eliminar `scripts/local-accounts-test.js`, `local-mode-test.js`, `local-persistence-test.js`, `sqlite-store-test.js`, `mode-test.js`, `auth-logging-test.js` (cobria els esdeveniments d'auth locals) i `hitster-hits-migration-test.js`. Verificació: cap fitxer de `scripts/` referencia `sqlite` ni `server/db/sqlite`.
- [x] 4.2 Simplificar `package.json`: treure `test:local`, `test:sqlite`, `test:local-*`, `test:mode`, `BINGO_SQLITE_PATH` dels scripts; fusionar `test:supabase-mode` com a `test`; moure `@supabase/supabase-js` a `dependencies` i regenerar `package-lock.json`. Verificació: `npm ci && npm test` passa.
- [x] 4.3 Simplificar `.github/workflows/ci.yml` (sense matriu, un sol job de tests). Verificació: el YAML és vàlid i `npm run lint && npm run format:check` passen.

## 5. Infra i documentació

- [x] 5.1 Eliminar `Dockerfile` i `.dockerignore` (si només servia el Dockerfile), l'entrada de `.gitguardian.yaml` sobre tests locals i `BINGO_MODE` i variables SQLite/`BINGO_ALLOW_SIGNUP` de `.env.example`. Verificació: `grep -rniE "BINGO_MODE|BINGO_SQLITE|BINGO_ALLOW_SIGNUP|dockerfile" . --exclude-dir=node_modules --exclude-dir=.git --exclude-dir=openspec` no retorna res.
- [x] 5.2 Actualitzar `README.md`, `docs/funcional.md` i `docs/tecnic.md`: treure el mode local, SQLite i Docker, i documentar com muntar un Supabase de desenvolupament. Verificació: cap d'aquests fitxers esmenta «mode local» ni `BINGO_MODE`.

## 6. Verificació final

- [x] 6.1 Executar `npm run lint`, `npm run format:check` i `npm test` des de zero, i `openspec validate eliminar-mode-local --strict`. Verificació: tot en verd.
