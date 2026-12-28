# Tasks

## 1. Línia base

- [x] 1.1 Executar tots els `npm run test:*` que no necessiten xarxa (`smoke`, `wizard`, `lyrics`, `finished`, `late-join`, `spotify-playback`, `spotify-credentials`, `spotify-secrets`, `persistence`, `auth`) i anotar el resultat com a referència; verificar que cada resultat queda registrat al commit de la tasca.
- [x] 1.2 Crear el tag `versio-supabase` al commit actual; verificar amb `git tag -l versio-supabase`.

## 2. Costura de persistència (cache de lletres)

- [x] 2.1 Afegir `readLyricsCache(keys)` i `writeLyricsCache(key, record)` a `server/db/repositories.js` (versió Supabase i versió en memòria) i fer que `server/lyrics.js` les usi sense importar `supabase`; verificar amb `npm run test:lyrics` i que `lyrics.js` no conté cap referència a `supabase`.
- [x] 2.2 Treure `supabase` i `supabaseConfigured` de les exportacions de `repositories.js` que usen les rutes i el servei de joc; verificar amb `grep -rn "supabase" server/routes server/services server/game.js` sense resultats i `npm run test:persistence` en verd.

## 3. Costura d'auth

- [x] 3.1 Moure `requireOrganizer` de `routes/games.js` a `server/auth/organizer-auth.js`, i fer que les rutes `groups`, `playlists` i `spotify` el reutilitzin en lloc de repetir el 401; verificar amb `npm run test:auth` i `npm run test:smoke`.

## 4. Costura de credencials de Spotify

- [x] 4.1 Crear `server/spotify-credentials.js` amb `getCredentials`, `getRefreshToken`, `saveRefreshToken`, `status`, `createOAuthState`, `consumeOAuthState`, `saveCredentials`, `deleteCredentials`, movent-hi tot l'accés a Supabase i a `spotify-secrets` des de `server/spotify.js`; verificar que `spotify.js` ja no importa `supabase` ni `spotify-secrets`.
- [x] 4.2 Moure les rutes `PUT/DELETE /api/spotify/credentials` a `server/routes/spotify-credentials.js` i registrar-les a `server/api.js`; verificar amb `npm run test:spotify-credentials`.
- [x] 4.3 Ajustar `scripts/spotify-playback-test.js` i `scripts/spotify-secrets-test.js` als nous punts de mock sense canviar el que verifiquen; verificar amb `npm run test:spotify-playback` i `npm run test:spotify-secrets`.

## 5. Servei de joc

- [x] 5.1 Crear `GameError` i moure a `server/services/game-service.js` les regles de `create`, `start`, `playlist`, `close` i `join`; verificar amb `npm run test:smoke`, `test:wizard` i `test:late-join`.
- [x] 5.2 Moure al servei `draw`, `reveal`, `pause`, `resume`, `mark`, `heartbeat`, `lyrics/offset` i `lyrics/prefetch`; verificar amb `npm run test:finished`, `test:lyrics` i `test:spotify-playback`.
- [x] 5.3 Deixar `routes/games.js` només amb anàlisi de petició, `requireOrganizer`, crida al servei i traducció de `GameError`; verificar que el fitxer queda per sota de ~100 línies i que tots els tests de les tasques 5.1 i 5.2 continuen en verd.

## 6. Registre de jocs

- [x] 6.1 Afegir a `server/games-catalog.js` el ganxo opcional `validateSetup(config, { songCount })`, moure-hi la comprovació de `cardPattern` del bingo i eliminar-la del servei; verificar amb `npm run test:wizard` (inclou configuracions de cartró invàlides).

## 7. Frontend

- [x] 7.1 Crear `public/admin-home.js` amb les funcions d'auth, credencials de Spotify, `spotifySetupGuide`, `spotifyConnectCard` i `home()`, i exposar `home` i `ensureAdminReady()`; carregar-lo a `public/index.html` abans d'`app.js`; verificar que arrencant `npm start` la home, el login i el formulari de credencials es veuen igual que abans.
- [x] 7.2 Fer que `wizardView` usi `ensureAdminReady()` en lloc de `/api/auth/me` i `/api/spotify/status` directes, i que `app.js` no contingui cap referència a Supabase ni a `auth`; verificar amb `grep -n "supabase\|api/auth" public/app.js` sense resultats i creant una partida de prova de punta a punta al navegador.

## 8. Documentació i comprovació final

- [x] 8.1 Afegir a `docs/tecnic.md` la llista tancada de fitxers substituïbles (taula del design, decisió 1) i com afegir un joc nou; verificar que la taula coincideix amb els fitxers reals.
- [x] 8.2 Executar de nou tots els tests de la tasca 1.1 i comparar amb la línia base; verificar que no hi ha cap diferència i que `git diff --stat versio-supabase..HEAD -- server/api.js` no mostra canvis de rutes ni de contracte.

## Workflow follow-up

- Revisar el resultat i fer merge a `main`.
- Després, el change següent (versió simple i repo públic) parteix d'aquest estat.
