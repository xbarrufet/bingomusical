# Design

## Context

Veure proposal.md (Why). Estat actual rellevant:

- Els refresh tokens ja són per organitzador i es xifren amb AES-256-GCM (format `v1.<iv>.<tag>.<dades>`) a `spotify_connections` ([server/spotify.js](../../../server/spotify.js)).
- `spotifyTokenRequest`, `spotifyConfigured`, `/login` i `/status` llegeixen `SPOTIFY_CLIENT_ID` i `SPOTIFY_CLIENT_SECRET` de `process.env`. `spotifyConfigured` també està duplicada a `server/auth/organizer-auth.js`.
- `secretMaterial()` alimenta tant la clau AES com el HMAC del `state`, amb fallbacks (secret key de Supabase, `SPOTIFY_CLIENT_SECRET`, `'development-only-key'`).
- `spotify_connections` té una política RLS `for all using (auth.uid() = organizer_id)`, de manera que un client amb la clau pública pot llegir el seu text xifrat.
- El callback és únic (`/api/spotify/callback`) i el `state` signat ja porta `organizerId`.

## Goals / Non-Goals

**Goals:**
- Que cap secret de Spotify de cap organitzador surti del backend, ni en clar ni xifrat.
- Que el model de claus sigui explícit: una clau per xifrar, una altra per signar, cap fallback.
- Mantenir el flux OAuth, el callback i la caché de tokens tal com són, només canviant d'on surten les credencials.

**Non-Goals:**
- Supabase Vault, rotació de claus i pantalla de configuració separada (vegeu proposal.md).
- Migrar connexions existents: s'invaliden (vegeu Migration Plan).

## Decisions

### 1. Taula nova `spotify_credentials`, no columnes a `spotify_connections`
`spotify_credentials(organizer_id pk → organizers, client_id text not null, client_secret_encrypted text not null, created_at, updated_at)`.
Les credencials existeixen abans que la connexió, i `refresh_token_encrypted` és `not null`; a més tenen un cicle de vida propi (es poden editar sense connexió). *Alternativa descartada*: fer `refresh_token_encrypted` nullable, que barreja dos cicles de vida i una fila "mig buida".
`client_id` es guarda en clar perquè no és secret i es mostra al formulari.

### 2. RLS tancada: només service role
A `spotify_credentials` s'activa RLS **sense cap política**, de manera que anon i authenticated no hi accedeixen. El backend hi accedeix amb la secret key. A `spotify_connections` es manté la política actual per no ampliar l'abast, però el seu contingut xifrat tampoc es retorna mai per l'API. *Alternativa descartada*: política `auth.uid() = organizer_id`, que exposaria el text xifrat al navegador sense necessitat.

### 3. Xifratge a Node, mateix format amb identificador de clau
Es reutilitza `encrypt`/`decrypt` amb AES-256-GCM per al `client_secret`. La clau surt **només** de `SPOTIFY_TOKEN_ENCRYPTION_KEY`; si falta, desar o llegir secrets llança un error explícit. El format `v1.` es manté i els secrets nous són compatibles amb el mateix esquema; si algun dia cal rotar, s'afegirà `v2.` amb identificador de clau. *Alternativa descartada*: Vault (vegeu Non-Goals i proposal), perquè qui tingui la service role desxifraria tots els secrets.

### 4. Clau pròpia per signar el `state`
El HMAC del `state` passa a una variable `SPOTIFY_STATE_SECRET`, també obligatòria. Així una filtració de la clau d'un sistema no compromet l'altre. *Alternativa*: derivar-la de la clau de xifratge amb HKDF; es descarta per mantenir-ho simple i explícit a la configuració.

### 5. Credencials resoltes per `organizerId` en un únic punt
Una funció `spotifyCredentials(organizerId)` carrega la fila, desxifra el secret i retorna `{ clientId, clientSecret }` o `null`. `spotifyTokenRequest(params, organizerId)`, `/login`, `/status`, el callback i el refresh la fan servir; les referències a `process.env.SPOTIFY_CLIENT_*` s'eliminen. No es cachegen els secrets desxifrats; el cost és una lectura per cada refresh, i els access tokens ja estan cachejats.

### 6. Validació en desar (resol l'obert del plantejament)
Abans d'acceptar unes credencials, el backend fa una petició `client_credentials` a Spotify. Detecta errors d'escriptura de l'id o del secret en el moment en què l'admin els introdueix, en lloc d'esperar l'error del primer OAuth. Si falla, no es desa res. *Alternativa descartada*: acceptar sense validar, que mou l'error a un lloc on és difícil entendre'l. Aquesta crida no valida la Redirect URI, que continua depenent de l'app de l'admin; el formulari la mostra per copiar.

### 7. Sense botó de "desconnectar" separat (resol l'obert del plantejament)
Esborrar les credencials elimina també la connexió (requisit "Canvi de credencials invalida la connexió"), així que cobreix el cas de desconnectar. Per no afegir un segon control amb semàntica poc clara, l'accés des de la topbar ofereix "Canviar credencials" i "Esborrar credencials i desconnectar".

### 8. Invalidació en canviar el `client_id`
En desar, si el `client_id` difereix de l'anterior, s'esborra la fila de `spotify_connections` i s'esborren els access tokens en memòria de l'organitzador. Si només canvia el secret, la connexió es manté.

### 9. Endpoint
`PUT /api/spotify/credentials` (desa o actualitza) i `DELETE /api/spotify/credentials` (esborra), en `server/routes/spotify.js`, ambdós amb `authenticateOrganizer`. `/status` retorna `{ configured, authenticated, redirectUri, clientId }`. La Redirect URI continua sent única i global (`SPOTIFY_REDIRECT_URI`).

## Risks / Trade-offs

- [Pèrdua o canvi de `SPOTIFY_TOKEN_ENCRYPTION_KEY` deixa tots els secrets il·legibles] → Guardar-la en un gestor de secrets, documentar-ho, i tractar un error de desxifratge com a "cal tornar a introduir les credencials" en comptes d'un 500 opac.
- [La clau del servidor és un únic punt de falla per a tots els secrets] → Acceptat: és la contrapartida de no dependre de Vault; el format versionat deixa oberta la rotació.
- [Les connexions existents queden invalidades] → Vegeu Migration Plan; l'impacte és que cada organitzador torna a configurar una vegada.
- [Una app de Spotify en mode desenvolupament només admet usuaris autoritzats al Dashboard] → Fora de control del sistema; el missatge d'error 403 existent ja ho indica.
- [Un `state` en vol quan s'esborren les credencials] → El callback ho detecta i informa (escenari a l'especificació).

## Migration Plan

1. Afegir `SPOTIFY_TOKEN_ENCRYPTION_KEY` (nova, aleatòria i estable) i `SPOTIFY_STATE_SECRET` a `config.env` i a Vercel **abans** de desplegar.
2. Aplicar la migració de `spotify_credentials` a Supabase.
3. Desplegar el codi.
4. Esborrar les files de `spotify_connections` existents (emeses amb l'app antiga) i retirar `SPOTIFY_CLIENT_ID` i `SPOTIFY_CLIENT_SECRET` de l'entorn.
5. Cada organitzador introdueix les seves credencials i torna a connectar.

Revertir: restablir el desplegament anterior. Les files noves a `spotify_credentials` no el molesten, però cal recuperar les variables d'entorn i les connexions antigues ja s'hauran esborrat.

**Nota**: si la clau actual de xifratge dels refresh tokens ja és `SPOTIFY_TOKEN_ENCRYPTION_KEY`, convé conservar-la; si el desplegament actual fa servir el fallback derivat de la secret key, les connexions antigues són il·legibles amb la clau nova (i s'esborren igualment al pas 4).
