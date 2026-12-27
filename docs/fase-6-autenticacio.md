# Fase 6 — Autenticació de l’organitzador

La fase 6 protegeix les operacions de l’organitzador amb Supabase Auth.

## Rutes protegides

- `POST /api/groups`
- `POST /api/games`
- `GET /api/games/:id` quan la vista és `admin`
- `POST /api/games/:id/draw`, `pause`, `resume` i `reveal`
- `POST /api/playlists/import`
- `GET /api/spotify/login`
- `POST /api/spotify/sync-playlist`

El navegador envia el JWT com a `Authorization: Bearer ...`. El backend valida
el token amb Supabase Auth i crea el perfil corresponent a `organizers`. Cada
partida queda associada al seu `host_id`; un altre organitzador rep `403`.

Les pantalles `screen`, `player` i l’entrada per QR continuen sent públiques.

## Desenvolupament

La pantalla inicial incorpora inici de sessió i alta de compte. Les claus
`SUPABASE_URL` i `SUPABASE_PUBLISHABLE_KEY` ja són suficients per al client; la
clau secreta continua només al backend.

Per provar el flux de producció cal crear un usuari a Supabase Auth i iniciar
sessió des de la pantalla inicial. Els tests locals utilitzen un bypass limitat
a `NODE_ENV=test`; no s’activa en producció.

## Google

Per activar el botó `Continuar amb Google`:

1. Crea un OAuth Client ID de tipus Web a Google Cloud.
2. Afegeix com a Authorized redirect URI la callback d’Auth de Supabase:
   `https://<project-ref>.supabase.co/auth/v1/callback`.
3. A Supabase, obre `Authentication → Providers → Google`, activa el provider i
   enganxa el Client ID i el Client Secret de Google.
4. A `Authentication → URL Configuration`, posa com a Site URL
   `https://bingomusical-pi.vercel.app` i afegeix també
   `https://bingomusical-pi.vercel.app/` a Redirect URLs.
   Si l'organitzador entra des de `/admin/mobile`, afegeix també
   `https://bingomusical-pi.vercel.app/admin/mobile` a Redirect URLs.

Supabase gestiona la redirecció de Google i torna a l’aplicació amb la sessió
al fragment de la URL; el frontend la desa per enviar el JWT a l’API.

## Correu i contrasenya

La pantalla inicial té un botó `Login` que obre un modal amb correu i contrasenya
(`Cancel·la`, `Sign up`, `OK`). El navegador usa Supabase Auth directament
(`signInWithPassword` i `signUp`) i desa el token igual que amb Google.

Cal activar `Authentication → Providers → Email` a Supabase. Si
`Confirm email` està activat, `Sign up` crea el compte però no inicia sessió: el
modal avisa que cal confirmar el correu primer.
