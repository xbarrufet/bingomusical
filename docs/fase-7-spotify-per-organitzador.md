# Fase 7 — Spotify per organitzador

Spotify no utilitza cap sessió ni credencials globals del procés. Cada organitzador
té la seva pròpia aplicació de Spotify Developer: les credencials (`client_id` i
`client_secret`) i la connexió queden associades a l’usuari autenticat de Supabase.

## Model

| Dada | On | Protecció |
|---|---|---|
| `client_id` | `spotify_credentials.client_id` | en clar (no és secret) |
| `client_secret` | `spotify_credentials.client_secret_encrypted` | AES-256-GCM |
| `refresh_token` | `spotify_connections.refresh_token_encrypted` | AES-256-GCM |
| access token | memòria del procés, per `organizer_id` | caduca (cau 60 s abans) |

`spotify_credentials` té RLS activada **sense cap política**: només el backend
(secret key de Supabase) hi accedeix. El `client_secret` mai es retorna al navegador;
`GET /api/spotify/status` només dóna `configured`, `authenticated`, `redirectUri` i `clientId`.

## Flux

1. L’organitzador inicia sessió i, al pas «Spotify», enganxa el seu Client ID i Client Secret.
2. `PUT /api/spotify/credentials` valida les credencials contra Spotify (`client_credentials`);
   només si són vàlides es desen (secret xifrat).
3. `GET /api/spotify/login` crea un `state` signat (HMAC) amb l’organitzador i va a Spotify
   amb el `client_id` d’aquell organitzador.
4. Spotify torna a `/api/spotify/callback`; el backend intercanvia el codi amb les credencials
   de l’organitzador del `state` i desa el `refresh_token` xifrat.
5. Cada petició refresca el token amb les credencials de l’organitzador corresponent.

L’estat OAuth caduca als deu minuts. Si les credencials s’esborren durant el flux, el callback
no intercanvia cap codi i redirigeix amb `spotify_error=spotify_not_configured`.

## Canviar o esborrar credencials

- Canviar el `client_id` o esborrar les credencials elimina la connexió (el refresh token només
  és vàlid amb l’app que l’ha emès) i els access tokens en memòria.
- Desar el mateix `client_id` amb un secret nou, o amb el secret buit, manté la connexió.
- `DELETE /api/spotify/credentials` esborra credencials i connexió.

## Configuració del servidor

```text
SPOTIFY_TOKEN_ENCRYPTION_KEY   obligatòria · clau ESTABLE · openssl rand -base64 32
SPOTIFY_STATE_SECRET           obligatòria · signa el state · openssl rand -base64 32
SPOTIFY_REDIRECT_URI           la mateixa per a tots els organitzadors
```

Sense fallbacks: si falta una clau, el backend falla amb un error explícit.
`SPOTIFY_CLIENT_ID` i `SPOTIFY_CLIENT_SECRET` de l’entorn ja no es fan servir.

- **`SPOTIFY_TOKEN_ENCRYPTION_KEY`**: si es perd o es canvia, els secrets i refresh tokens desats
  es tornen il·legibles. L’aplicació ho detecta (error 409) i demana tornar a introduir les credencials.
  Guarda-la en un gestor de secrets.
- **`SPOTIFY_STATE_SECRET`**: es pot canviar en qualsevol moment; només trenca els logins de Spotify
  que estiguin a mig fer (duren 10 minuts).

Cada organitzador ha de registrar aquesta Redirect URI a la seva app de Spotify:

```text
http://127.0.0.1:3000/api/spotify/callback
```

## Migració des del model global

1. Afegeix les dues claus a `config.env` i a Vercel **abans** de desplegar.
2. Aplica `supabase/migrations/202612270003_spotify_credentials.sql`.
3. Desplega.
4. Esborra les files existents de `spotify_connections` (emeses amb l’app antiga):
   `delete from public.spotify_connections;`
5. Retira `SPOTIFY_CLIENT_ID` i `SPOTIFY_CLIENT_SECRET` de l’entorn.
6. Cada organitzador introdueix les seves credencials i torna a connectar.

## Proves

```bash
npm run test:spotify-secrets       # xifratge, state i absència de fallbacks
npm run test:spotify-credentials   # credencials, aïllament i invalidació (Supabase i Spotify simulats)
npm run test:supabase              # comprova la taula i que la clau pública no la pot llegir
```
