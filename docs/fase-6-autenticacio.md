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
