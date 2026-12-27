# Proposal

## Why

Les credencials de l'aplicació de Spotify (`SPOTIFY_CLIENT_ID` i `SPOTIFY_CLIENT_SECRET`) són globals i viuen a l'entorn del servidor, tot i que els refresh tokens ja són per organitzador. Cada administrador ha de poder fer servir la seva pròpia aplicació de Spotify Developer, i el servidor no pot dependre d'unes credencials úniques i compartides.

## What Changes

- Cada organitzador desa el seu `client_id` i el seu `client_secret` de Spotify a Supabase. El `client_secret` es guarda xifrat (AES-256-GCM) i el `client_id` en clar.
- Tot el flux de Spotify (inici d'OAuth, callback, refresh de tokens, estat) fa servir les credencials de l'organitzador autenticat, identificat per `organizerId`.
- Nou endpoint per desar, actualitzar i esborrar les credencials d'un organitzador. El `client_secret` mai es retorna al navegador.
- El pas "Spotify" de la pantalla principal substitueix la guia "posa-ho a l'env" per un formulari de credencials, amb la Redirect URI per copiar. Des de la topbar es poden editar o esborrar més endavant.
- Canviar o esborrar les credencials elimina la connexió existent de l'organitzador, perquè un refresh token només és vàlid amb el `client_id` que l'ha emès.
- `SPOTIFY_TOKEN_ENCRYPTION_KEY` passa a ser obligatòria, sense fallbacks a la secret key de Supabase ni a una clau de desenvolupament. El `state` d'OAuth se signa amb una clau pròpia i separada.
- **BREAKING**: `SPOTIFY_CLIENT_ID` i `SPOTIFY_CLIENT_SECRET` de l'entorn deixen de fer-se servir i no hi ha fallback. Les connexions existents, emeses amb les credencials de l'entorn, queden invalidades i l'organitzador ha de configurar les seves credencials i tornar a connectar.

Fora d'abast: pantalla de perfil o configuració separada, Supabase Vault, rotació de claus de xifratge.

## Capabilities

### New Capabilities
<!-- Cap: les credencials formen part de la integració amb Spotify ja existent. -->

### Modified Capabilities
- `spotify-integration`: l'estat i l'inici d'OAuth depenen de les credencials de l'organitzador i no de l'entorn; el callback i el refresh les utilitzen; nou requisit per gestionar-les (desar, actualitzar, esborrar, mai exposar el secret); el xifratge exigeix una clau dedicada obligatòria.

## Impact

- **Base de dades**: nova taula `spotify_credentials` (`organizer_id`, `client_id`, `client_secret_encrypted`, marques de temps) amb RLS que només permet la service role. Migració nova a `supabase/migrations/`.
- **Backend**: [server/spotify.js](server/spotify.js) (`spotifyTokenRequest`, `spotifyConfigured`, `spotifyStatus`, `spotifyAccessToken`, `spotifyCallback`, claus de xifratge i de `state`), [server/routes/spotify.js](server/routes/spotify.js) (`/login`, `/status`, nou `/credentials`) i [server/auth/organizer-auth.js](server/auth/organizer-auth.js) (`spotifyConfigured`).
- **Frontend**: [public/app.js](public/app.js) (`spotifySetupGuide`, pas Spotify, accés des de la topbar) i els estils corresponents.
- **Configuració i docs**: `config.env` i l'exemple, [docs/fase-7-spotify-per-organitzador.md](docs/fase-7-spotify-per-organitzador.md) i la configuració de Vercel (variables eliminades i clau de xifratge obligatòria).
- **Operació**: tots els organitzadors actuals han de tornar a configurar i connectar Spotify.
