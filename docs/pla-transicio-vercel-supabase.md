# Pla de transició a Vercel + Supabase

## 1. Objectiu

Portar Bingo Musical des de l’MVP local a una arquitectura de cost inicial zero, adequada per a ús familiar i d’amics:

- frontend i API a Vercel;
- persistència a Supabase/Postgres;
- autenticació d’organitzadors amb Supabase Auth;
- integració de Spotify amb OAuth per usuari;
- manteniment del desenvolupament local amb `npm start`.

L’MVP actual es conservarà com a punt de partida i com a fallback. No es farà una reescriptura completa: es migrarà per capes.

## 2. Arquitectura objectiu

```text
Navegador de l’organitzador i mòbils
                 |
                 v
              Vercel
      frontend + API Functions
                 |
                 v
             Supabase
      Postgres + Auth + Realtime
                 |
                 v
          Spotify Web API
```

### Components

| Àrea | Tecnologia | Responsabilitat |
|---|---|---|
| Frontend | Vercel + JavaScript modular/Vite | Pantalles, QR, cartrons i rànquing |
| API | Vercel Functions Node.js | Grups, partides, Spotify i autorització |
| Dades | Supabase Postgres | Estat persistent de grups i partides |
| Identitat | Supabase Auth | Comptes dels organitzadors |
| Temps real | Supabase Realtime o polling | Participants, estat i resultats |
| Secrets | Vercel Environment Variables | Client secret de Spotify i secrets del backend |
| Música | Spotify Web API | Playlists, playback i refresh de tokens |

Vercel crea Functions Node.js a partir de fitxers dins d’`api/`; aquestes funcions són adequades per a endpoints HTTP curts. [Vercel Node.js Functions](https://vercel.com/docs/functions/runtimes/node-js)

## 3. Estat actual de l’MVP

L’MVP actual funciona amb un servidor Node.js únic i manté en memòria:

- grups;
- participants;
- partides;
- cartrons;
- marques;
- tokens i estat d’autenticació de Spotify.

Aquesta arquitectura no és suficient per a Vercel perquè les Functions poden iniciar-se, reutilitzar-se o escalar independentment. Qualsevol estat necessari per a una petició ha d’estar a Supabase, no en variables globals ni en `Map()`.

## 4. Fases de migració

### Fase 0 — Protegir l’MVP

- Mantenir el tag `v1.0-mvp`.
- Conservar `npm start` per a desenvolupament local.
- Crear una prova del flux actual:
  - crear partida;
  - unir participants;
  - generar cartrons;
  - marcar cançons;
  - finalitzar i mostrar resultats.
- No canviar el comportament de Spotify durant la primera fase de refactor.

**Criteri de sortida:** podem tornar a l’MVP amb Git i executar-lo localment.

### Fase 1 — Preparar Vercel sense persistència nova

- Crear `vercel.json`.
- Mantenir `public/` com a frontend estàtic inicial.
- Crear una entrada `api/index.js` o `api/index.mjs` per a les peticions HTTP.
- Afegir rewrites perquè `/api/*` arribi a la Function.
- Fer que el frontend utilitzi URLs relatives com `/api/groups`.
- Configurar les variables d’entorn de desenvolupament i producció.

Exemple conceptual:

```text
api/index.js              → entrada de Vercel Functions
server/routes/groups.js   → rutes de grups
server/routes/games.js    → rutes de partides
server/routes/spotify.js  → rutes de Spotify
server/services/          → lògica de domini
server/db/                → accés a Supabase
public/                   → frontend
```

**Criteri de sortida:** Vercel serveix el frontend i una ruta `/api/health` respon correctament.

### Fase 2 — Separar `server.js`

Dividir el servidor actual en mòduls sense canviar les respostes de l’API:

```text
server/
  auth/
    organizer-auth.js
  db/
    supabase.js
    repositories.js
  routes/
    groups.js
    games.js
    playlists.js
    spotify.js
  services/
    group-service.js
    game-service.js
    playlist-service.js
    spotify-service.js
```

Durant aquesta fase, els serveis poden tenir un repositori temporal en memòria per facilitar la comparació amb l’MVP. L’entrada de Vercel no ha de dependre de `http.createServer()` ni de `server.listen()`.

**Criteri de sortida:** l’API es pot executar localment i des de Vercel amb les mateixes rutes.

### Fase 3 — Crear el projecte Supabase

- Crear un projecte Supabase Free.
- Crear les migracions SQL dins del repositori.
- Activar Auth per al tipus d’inici de sessió escollit.
- Configurar les claus:
  - `SUPABASE_URL`;
  - `SUPABASE_ANON_KEY` per al client quan sigui necessari;
  - `SUPABASE_SERVICE_ROLE_KEY` només al backend.
- No posar mai la service role key al bundle del frontend.

El pla Free inclou una base de dades de 500 MB i fins a dos projectes actius, però els projectes poden pausar-se després d’un període d’inactivitat. [Supabase pricing](https://supabase.com/pricing)

### Fase 4 — Model de dades

Esquema inicial recomanat:

```text
organizers
  id uuid primary key              -- coincideix amb auth.users.id
  display_name text
  created_at timestamptz

spotify_connections
  organizer_id uuid primary key
  spotify_user_id text
  refresh_token_encrypted text
  scopes text[]
  connected_at timestamptz
  updated_at timestamptz

groups
  id text primary key
  host_id uuid
  name text
  status text                      -- lobby/selecting/playing/finished
  created_at timestamptz

participants
  id uuid primary key
  group_id text
  name text
  join_token_hash text
  connected_at timestamptz

games
  id text primary key
  group_id text
  playlist_id text
  playlist_snapshot jsonb
  card_fields text[]
  status text                      -- playing/finished
  created_at timestamptz
  finished_at timestamptz

cards
  id uuid primary key
  game_id text
  participant_id uuid
  cells jsonb

draws
  id uuid primary key
  game_id text
  playlist_number integer
  song_snapshot jsonb
  revealed boolean
  drawn_at timestamptz

marks
  game_id text
  participant_id uuid
  cell_id text
  marked_at timestamptz
  primary key (game_id, participant_id, cell_id)
```

Les playlists i les cançons utilitzades en una partida s’han de guardar com a snapshot. Això evita que un canvi posterior de la playlist alteri una partida ja creada.

### Fase 5 — Migrar els grups i les partides

- Substituir `groups.get()` i `groups.set()` pel repositori de grups.
- Substituir `games.get()` i `games.set()` pel repositori de partides.
- Generar els cartrons en iniciar el joc i guardar-los a `cards`.
- Guardar cada canvi de marca a `marks`.
- Calcular els resultats amb una consulta o servei determinista.
- Afegir transaccions o comprovacions d’estat per evitar iniciar dues vegades el mateix grup.

**Criteri de sortida:** una partida sobreviu a una nova invocació de la Function i dos dispositius veuen el mateix estat.

### Fase 6 — Autenticació de l’organitzador

- L’organitzador inicia sessió amb Supabase Auth.
- El frontend envia el JWT de Supabase a les rutes protegides.
- El backend valida l’usuari abans de permetre:
  - començar el joc;
  - controlar Spotify;
  - extreure o pausar cançons;
  - finalitzar la partida;
  - veure tokens o configuració de Spotify.
- Els participants no necessiten compte: entren amb QR i token de sala.

Les polítiques RLS de Supabase s’han d’aplicar a les dades exposades al client. Les operacions amb `service_role` quedaran al backend.

### Fase 7 — Spotify per usuari

Flux:

```text
Organitzador inicia sessió
          |
          v
Connecta Spotify
          |
          v
/api/spotify/callback
          |
          v
refresh_token associat a organizer_id
```

Redirect URIs:

```text
Desenvolupament:
http://localhost:3000/api/spotify/callback

Producció:
https://bingo-musical.vercel.app/api/spotify/callback
```

La URI s’ha de registrar al dashboard de Spotify i ha de coincidir exactament amb la utilitzada en cada entorn. [Spotify Redirect URIs](https://developer.spotify.com/personal/documentation/web-api/concepts/redirect_uri)

Regles de seguretat:

- `SPOTIFY_CLIENT_SECRET` només a Vercel Environment Variables del backend;
- el `refresh_token` xifrat abans de guardar-lo;
- mai retornar el refresh token al navegador;
- refrescar l’`access_token` abans de cada operació que ho necessiti;
- tornar a demanar autorització si Spotify retorna `invalid_grant`.

Spotify indica que els refresh tokens són credencials sensibles i permeten obtenir access tokens nous quan l’actual caduca. [Spotify Refresh Tokens](https://developer.spotify.com/personal/documentation/web-api/concepts/refresh-tokens)

### Fase 8 — Temps real

Primera versió:

- mantenir polling de 1–2 segons;
- consultar Supabase des del backend;
- guardar `last_seen_at` per detectar participants desconnectats.

Segona versió opcional:

- utilitzar Supabase Realtime per a `groups`, `participants`, `games` i `draws`;
- eliminar el polling de les pantalles de sala i resultats.

No és necessari introduir Realtime abans que el model persistent sigui estable.

### Fase 9 — Desplegament

1. Crear el projecte Vercel i connectar el repositori.
2. Configurar les variables d’entorn per a Preview i Production.
3. Crear el projecte Supabase de desenvolupament.
4. Executar les migracions SQL.
5. Fer deploy Preview.
6. Provar OAuth de Spotify amb la redirect URI de Preview.
7. Provar una partida completa amb diversos mòbils.
8. Configurar la redirect URI definitiva de producció.
9. Fer deploy Production.
10. Mantenir el servidor local de l’MVP com a fallback.

## 5. Pausa automàtica de Supabase Free

Els projectes Free poden pausar-se si tenen poca activitat durant set dies. Supabase permet restaurar-los des del Dashboard i també exposa l’endpoint de Management API:

```http
POST https://api.supabase.com/v1/projects/{PROJECT_REF}/restore
Authorization: Bearer {SUPABASE_MANAGEMENT_TOKEN}
```

Aquest token és diferent de les claus normals de Supabase i no s’ha d’exposar al frontend. Requereix permisos de gestió del projecte: [Supabase Restore Project API](https://supabase.com/docs/reference/api/v1-restore-a-project)

Estratègia inicial:

- acceptar que el projecte de desenvolupament pugui pausar-se;
- recuperar-lo manualment si cal;
- no afegir automatització fins que el joc estigui estable.

Si el projecte es converteix en servei d’ús habitual, passarem a Supabase Pro per evitar la pausa automàtica.

## 6. Seguretat

- No guardar secrets al repositori.
- No posar `SUPABASE_SERVICE_ROLE_KEY` al frontend.
- No exposar `SUPABASE_MANAGEMENT_TOKEN` a cap ruta pública.
- Activar RLS a les taules accessibles des del client.
- Verificar `host_id` abans de modificar una partida.
- Guardar hashes dels tokens de participants, no els tokens en clar.
- Validar que una marca pertany al participant i cartró correctes.
- Limitar la freqüència de creació de grups i intents de login.
- No imprimir tokens als logs de Vercel ni a errors de Spotify.

## 7. Rollback

- El tag `v1.0-mvp` continua sent el rollback funcional.
- Cada canvi de base de dades s’executarà amb migració versionada.
- Les dades de playlist es guardaran com snapshots, no com referències destructives.
- Vercel permet tornar a un deploy anterior si una versió falla.
- El backend local no s’eliminarà fins que el flux de producció superi les proves.

## 8. Criteris d’acceptació

La migració es considerarà completa quan:

- el frontend carregui des de Vercel;
- `/api/health` respongui correctament;
- un organitzador pugui iniciar sessió;
- Spotify es pugui connectar amb una redirect URI de producció;
- els tokens de Spotify quedin associats a l’organitzador;
- un grup i una partida quedin persistits a Supabase;
- una partida continuï existint després de reiniciar o escalar Vercel Functions;
- dos mòbils puguin entrar via QR i veure els canvis;
- les marques i resultats quedin guardats;
- no hi hagi secrets dins del bundle del frontend;
- el projecte funcioni dins dels límits del pla Free per a ús familiar.

## 9. Ordre recomanat

1. Protegir l’MVP amb tag i proves.
2. Modularitzar definitivament `server.js`.
3. Crear l’entrada `api/` compatible amb Vercel.
4. Crear l’esquema Supabase i les migracions.
5. Migrar grups i partides fora de memòria.
6. Afegir Supabase Auth per a l’organitzador.
7. Migrar Spotify a tokens per usuari.
8. Fer deploy Preview i provar amb mòbils reals.
9. Afegir Realtime si el polling ja funciona.
10. Publicar Production i documentar el procediment de rollback.
