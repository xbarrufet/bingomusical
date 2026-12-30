## 1. Mode i secrets

- [x] 1.1 `server/mode.js`: valors `local`/`supabase`, àlies `simple`, exportar `isLocal` (i `isSimple` com a sinònim); adaptar tests de `resolveMode`
- [x] 1.2 `server/spotify/secrets.js`: `localSecrets()` que genera i desa a `data/secrets.json` (0600) la clau de xifratge i el secret d'`state` en mode local; supabase continua exigint-los
- [x] 1.3 Test dels secrets (generació, reutilització, permisos 0600, supabase sense variables falla)

## 2. SQLite i auth local

- [x] 2.1 `server/db/sqlite.js`: migració 2 amb `users`, `sessions`, `spotify_credentials`, `spotify_connections`; purga de sessions caducades a l'arrencada
- [x] 2.2 `server/auth/local-auth.js`: registre, login, logout, `me`, hash `scrypt`, tokens opacs amb hash i caducitat, límit d'intents, longitud mínima, `BINGO_ALLOW_SIGNUP`
- [x] 2.3 `server/auth/organizer-auth.js`: la costura tria `local-auth` en mode local; eliminar `simple-auth.js`
- [x] 2.4 `server/routes/auth.js` i `server/api.js`: `config`/`me` a tots dos modes, `register`/`login`/`logout` només en local; `spotify-credentials` carregat també en local

## 3. Credencials de Spotify per usuari

- [x] 3.1 Extreure la lògica comuna de `credentials-supabase.js` a `credentials-common.js` amb una interfície de magatzem
- [x] 3.2 `credentials-local.js` (magatzem SQLite) i adaptar `credentials-supabase.js` al magatzem
- [x] 3.3 `server/spotify/credentials.js`: triar per mode; eliminar `credentials-simple.js`, el fitxer de token i la lectura de `SPOTIFY_CLIENT_ID/SECRET/REFRESH_TOKEN`
- [x] 3.4 Comprovar `organizerId` = id d'usuari a servei, `hostId`, llistat de partides obertes i `requireOrganizer` per propietari en local

## 4. Costures i servidor

- [x] 4.1 `server/http.js`: servir `modes/local.js` com a `/admin-home.js` en mode local (i `vercel.json` si cal)
- [x] 4.2 Façanes de repositoris, TV i Karaoke: escriure a SQLite quan `isLocal`

## 5. Frontend

- [x] 5.1 Moure `spotifySetupGuide`, `spotifyConnectCard` i el modal de login a un mòdul comú reutilitzat per `supabase.js` i `local.js`
- [x] 5.2 `public/js/modes/local.js`: login/registre amb nom d'usuari i contrasenya, sense Google ni `supabase-js`, amagant el registre si `signupOpen` és fals
- [x] 5.3 Eliminar `modes/simple.js`; actualitzar llistes d'assets dels service workers i `frontend-modules-test`

## 6. Tests

- [x] 6.1 Adaptar `simple-mode-test`, `auth-test` i els tests de Spotify al mode local
- [x] 6.2 Nous tests: registre, duplicats, contrasenya curta, login, logout, caducitat, intents (429), `BINGO_ALLOW_SIGNUP=0`
- [x] 6.3 Nous tests: credencials xifrades per usuari, aïllament entre usuaris, partides per propietari, persistència després de reiniciar
- [x] 6.4 Actualitzar el mínim de tests a `.github/workflows/ci.yml` i verificar `npm test`, lint i format

## 7. Docs i desplegament

- [x] 7.1 README, `docs/tecnic.md`, `docs/funcional.md`: modes, alta, secrets, ruptura i migració des del mode simple
- [x] 7.2 `Dockerfile`, `.env.example`: variables del mode local (`BINGO_MODE=local`, `BINGO_ALLOW_SIGNUP`, `BINGO_SQLITE_PATH`), eliminar les de Spotify
- [ ] 7.3 Verificació manual en navegador: registre, login, credencials, connexió Spotify, nova partida, aïllament entre dos usuaris
