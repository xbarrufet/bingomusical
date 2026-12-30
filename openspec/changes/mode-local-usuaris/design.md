## Context

Avui hi ha dos modes. `simple`: un organitzador fix (`simple-auth.js`), Spotify per variables d'entorn i fitxer de token (`credentials-simple.js`), SQLite per a partides/TV/lletres. `supabase`: login amb Supabase (Google i correu/contrasenya), credencials de Spotify per organitzador xifrades a Postgres (`credentials-supabase.js`). Les costures (`organizer-auth.js`, `spotify/credentials.js`, façanes de repositoris) trien implementació segons `server/mode.js`. El front té `modes/simple.js` i `modes/supabase.js`, servits com a `/admin-home.js`.

L'objectiu és que el mode local tingui paritat funcional amb Supabase (usuaris, partides per propietari, credencials per usuari) amb SQLite i sense serveis externs, i preparar un futur `temps-real-supabase`.

## Goals / Non-Goals

**Goals:**
- Mode `local` amb usuaris i sessions propis, credencials de Spotify per usuari i xifrades.
- Una sola lògica de credencials; cada mode només aporta el magatzem.
- Cap canvi a l'API de partides ni al mode supabase.

**Non-Goals:**
- Administració d'usuaris, invitacions, recuperació de contrasenya, OAuth/Google al mode local.
- Migració automàtica de dades del mode simple (el token de Spotify s'ha de tornar a connectar).
- Temps real (futur change).

## Decisions

1. **Auth local propi amb `crypto.scrypt`**, sense dependències. Hash `scrypt$N$salt$hash`, comparació amb `timingSafeEqual`. Alternativa descartada: bcrypt/argon2 (dependència nativa, complica Docker/Vercel).
2. **Sessions amb token opac** de 32 bytes aleatoris; a SQLite només el SHA-256 del token amb `expires_at` (30 dies). S'envia com a `Authorization: Bearer`, per tant el front (`adminAuthToken`, `localStorage`) i `requireOrganizer` funcionen igual. Alternativa descartada: JWT (no es pot revocar sense estat) i cookies (el front i la TV ja usen Bearer).
3. **Contracte d'`organizer-auth.js`**: `local-auth.js` exposa el mateix `authenticateOrganizer`/`requireOrganizer` que `supabase-auth.js`; `organizerId` = id d'usuari, i `games.hostId` ja existeix, així que llistats i control per propietari no canvien.
4. **Rutes `/api/auth/*` per mode**: `routes/auth.js` serveix `config` i `me` a tots dos modes; `register`, `login` i `logout` només al local. `config` retorna `{ mode, signupOpen }` en local.
5. **Límit d'intents**: mapa en memòria per `usuari+IP` (5 fallits / 15 min). Suficient per a un procés únic; al mode Supabase ja ho fa Supabase.
6. **SQLite migració 2** (`user_version` 2): `users(id, username, username_lower unique, password_hash, created_at)`, `sessions(token_hash pk, user_id, expires_at, created_at)`, `spotify_credentials`, `spotify_connections` amb les mateixes columnes que a Postgres perquè la lògica comuna les tracti igual. Sessions caducades s'esborren a l'arrencada.
7. **Credencials: extreure la lògica comuna** de `credentials-supabase.js` (validació amb Spotify, xifratge, invalidació en canviar credencials, `status`, state d'OAuth signat) a `credentials-common.js` amb una interfície de magatzem (`get/save/delete` de credencials i connexió); `credentials-supabase.js` i `credentials-local.js` només implementen el magatzem. S'eliminen `credentials-simple.js` i el fitxer de token.
8. **Claus**: `secrets.js` obté la clau i el secret d'`state` de l'entorn; si falten i el mode és local, `ensureLocalSecrets()` els genera, els desa a `data/secrets.json` amb 0600 i els reutilitza. En supabase continuen obligatoris.
9. **Nom del mode**: `local`; `simple` com a àlies. `mode.js` exporta `isLocal` i manté `isSimple` com a sinònim fins que el codi es migri, per no tocar-ho tot alhora.
10. **Front**: `modes/local.js` reutilitza el modal de login i la guia de credencials. Per evitar duplicar, els components compartits (`spotifySetupGuide`, `spotifyConnectCard`, modal) es mouen a un mòdul comú (`admin/auth-ui.js`) que importen `supabase.js` i `local.js`; el local només substitueix signIn/signUp per `POST /api/auth/login|register`.
11. **Repositoris sense canvis de costura**: ja trien per `supabaseConfigured`; el local escriu a SQLite sempre que `isLocal`.

## Risks / Trade-offs

- **Ruptura per als qui usen el mode simple** (Spotify per `.env`) → es documenta; tornar a introduir credencials és un pas únic i es mostra una guia a la pantalla d'inici.
- **Claus generades a `data/`**: perdre el fitxer fa il·legibles les credencials desades → l'usuari només ha de tornar-les a introduir; es documenta fer còpia de `data/`.
- **Rate limit en memòria** es perd en reiniciar i no val amb diversos processos → acceptable per a mode local de procés únic.
- **Alta oberta** en una instància exposada a Internet permet crear comptes → `BINGO_ALLOW_SIGNUP=0` la tanca; es documenta.
- **Contrasenyes pròpies**: assumim la responsabilitat del seu emmagatzematge → scrypt amb sal, mai a logs ni respostes.

## Migration Plan

1. Implementar migració SQLite 2 (idempotent, `user_version`).
2. Desplegar el mode local; els usuaris existents del mode simple creen un compte i introdueixen les credencials de Spotify. Les partides existents amb `hostId = 'organizer'` no tenen propietari: queden orfes i s'esborren per la neteja habitual (en acabar o als 7 dies).
3. Rollback: tornar a la versió anterior; el fitxer SQLite és compatible cap enrere (taules noves ignorades).

## Assumptions (propostes per defecte, no confirmades)

- Clau de xifratge i secret d'`state` generats a `data/` amb 0600 si falten en local.
- Mode anomenat `local` amb `simple` com a àlies temporal.
- El mode supabase manté Google i correu/contrasenya.
- Nom d'usuari lliure (3–40 caràcters, sense correu); contrasenya mínima 8; sessions de 30 dies; 5 intents/15 min.

## Open Questions

- Cal permetre canviar la contrasenya des de la interfície? Es deixa fora d'aquest change.
