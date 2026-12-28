# Proposal

## Why

Es vol que qualsevol persona pugui allotjar l'aplicació a casa seva sense Supabase, sense login i amb la configuració de Spotify a variables d'entorn, mantenint al mateix temps la versió actual amb Supabase. El change `preparar-separacio-nucli` ja ha aïllat les costures (auth, persistència, credencials de Spotify, UI d'accés); ara es pot oferir les dues maneres de funcionar **en un sol repo**, triades per configuració, en lloc de mantenir dos repos sincronitzats.

## What Changes

- Afegir un selector de mode `BINGO_MODE=simple|supabase`. Si no s'indica, és `supabase` quan hi ha `SUPABASE_URL` i `simple` en cas contrari.
- **Mode simple**, pensat per a un servidor propi d'un sol organitzador:
  - Sense login: l'organitzador és una identitat única; tots els endpoints d'organitzador són accessibles.
  - Client ID, Client Secret i Redirect URI de Spotify a `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET` i `SPOTIFY_REDIRECT_URI`.
  - El refresh token de Spotify es desa en un fitxer local (o es llegeix de `SPOTIFY_REFRESH_TOKEN`); l'`state` d'OAuth viu en memòria.
  - Partides i cache de lletres només en memòria: no hi ha historial i un reinici les esborra.
  - La pantalla d'inici mostra el pas de connexió amb Spotify sense login ni formulari de credencials.
- **Mode supabase**: es manté tal com és.
- Afegir un endpoint `GET /api/mode` perquè el frontend triï la pantalla d'accés, i carregar el `<script>` de supabase-js només en mode supabase.
- Passar `@supabase/supabase-js` a `optionalDependencies` perquè el mode simple no el necessiti.
- Afegir `Dockerfile`, `.env.example` i un README de self-hosting. Eliminar la dependència de Vercel del mode simple (Vercel continua servint el mode supabase).

## Capabilities

### New Capabilities
- `operating-modes`: selecció del mode de funcionament i comportament del mode simple (organitzador únic, Spotify per entorn, persistència del token, estat en memòria, UI d'accés, desplegament propi), incloent l'abast dels requisits d'autenticació i de credencials existents, que només s'apliquen en mode supabase.

### Modified Capabilities
Cap. Els requisits de `organizer-auth` i de credencials per organitzador de `spotify-integration` no es reescriuen: queden acotats al mode supabase pel requisit d'abast de `operating-modes`.

## Impact

- Codi: nou `server/mode.js`; un `index.js` per costura (`auth`, `db`, credencials) que tria la implementació; noves implementacions simples; `server/api.js` (rutes condicionals i `/api/mode`); `public/admin-home.js` (o un fitxer per mode) i `public/index.html`.
- Configuració: `BINGO_MODE`, `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `SPOTIFY_REFRESH_TOKEN` (opcional), `SPOTIFY_TOKEN_FILE` (opcional).
- Desplegament: `Dockerfile` i `.env.example`; Vercel només per al mode supabase.
- Seguretat: en mode simple qualsevol amb accés a la URL controla `/admin`; s'ha de protegir amb la xarxa o un proxy. Un `ADMIN_PASSWORD` opcional queda fora d'abast.
- Fora d'abast: neteja de l'historial amb `filter-repo` i fer públic el repo (decisions de l'usuari, prèvies a publicar).
