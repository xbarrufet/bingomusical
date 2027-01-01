# Bingo Musical — Document tècnic

Arquitectura, model de dades, seguretat i fluxos. Per al comportament des de la perspectiva
de l'usuari, vegeu [funcional.md](funcional.md); per instal·lar-la, el [README](../README.md).

## 1. Arquitectura

```text
  Navegadors (organitzador PC/mòbil, TV, jugadors)
        |  HTML/JS/CSS estàtics  +  API JSON (polling)
        v
  +------------------------------ Vercel ------------------------------+
  |  public/  (frontend estàtic, SPA amb fallback a index.html)         |
  |  api/index.js  --> server/http.js  --> server/api.js  --> rutes     |
  +----------+---------------------------+------------------------------+
             |                           |
             v                           v
       Supabase                     Spotify Web API / Accounts
  Postgres + Auth (RLS)             OAuth, playlists, reproducció
             ^
             |  LRCLIB (lletres, públic)
```

| Capa | Tecnologia | Responsabilitat |
|---|---|---|
| Frontend | JavaScript pla amb mòduls ES natius (`public/js/`), sense *build* | Totes les pantalles, QR (`vendor/qrcode.js`), escàner (`vendor/jsQR.js`), PWA |
| API | Node.js (la imatge Docker usa la 22), mòduls CommonJS, sense framework | Rutes HTTP, regles del joc, integració amb Spotify i LRCLIB |
| Dades i identitat | Supabase (Postgres + Auth) | Estat persistent i comptes d'organitzador |
| Música | Spotify Web API | Playlists i control de la reproducció |
| Metadades | MusicBrainz (Hitster Hits) i LRCLIB (lletres) | Verificació d'any/artista sota demanda i lletres sincronitzades |
| Hosting | Vercel (estàtic + una Function Node) | Mateix domini per a frontend i API |

Decisions principals:

- **Un sol codi per a local i producció.** `server.js` arrenca un servidor HTTP a `0.0.0.0:3000` per a `npm start`; a Vercel, `api/index.js` reutilitza el mateix `handleHttpRequest`. `vercel.json` envia `/api/*` a la Function i la resta a `index.html`.
- **L'estat viu a Supabase, no al procés.** Les Functions de Vercel poden arrencar-se o escalar de manera independent, així que cada petició reconstrueix la partida a partir de les taules. Sense Supabase configurat, el repositori cau a `Map()` en memòria: és el **mode local** (vegeu «Modes de funcionament»), pensat per a self-hosting amb usuaris propis i SQLite, i també el que fan servir els tests.
- **Polling, no temps real.** Les pantalles consulten l'estat periòdicament (també les rondes de Hitster i les Smart TV). Supabase Realtime queda com una optimització futura.
- **Cap secret al navegador.** La clau secreta de Supabase, les credencials de Spotify i les claus de xifratge només existeixen al backend.
- **Pla descartat:** hosting a Firebase (comparat i no escollit).

### Estructura del codi

```text
server.js                       arrencada local
api/index.js                    entrada de la Function de Vercel
server/
  http.js                       HTTP, fitxers estàtics, callback d'OAuth
  api.js                        enrutament /api/*
  routes/ auth|groups|games|tv|playlists|spotify|spotify-credentials|hitster-soundtracks|hitster-hits
  services/game-service.js      façana: cicle de vida compartit (entrar, extreure, pausar...); el que és propi
                                d'una família es delega al registre `FAMILIES` (start, markCell, tick, timerRuns)
  services/errors.js            GameError i fail()
  services/game-support.js      helpers compartits (playlist, sincronització de playback, assertHitster,
                                requireHitsterRound...)
  services/game-log.js          logger de partida (gameId, gameType) i origen de l'acció
  services/bingo-service.js     Bingo: cartró, inici i marcatge
  services/discovery-service.js Descobriment (sense jugadors)
  services/hitster/             game.js (crear, iniciar, marcar), rounds.js (preparar, respondre, validar, tancar),
                                questions.js (preguntes i correcció, pur), custom-review.js (revisió de dades Custom)
  services/                     altres capes (group, playlist, spotify, musicbrainz,
                                hitster-soundtrack, hitster-hits)
  mode.js                       resol BINGO_MODE (local | supabase; simple = àlies de local)
  auth/                         organizer-auth.js (selector), supabase-auth.js, local-auth.js
  db/supabase.js                carrega l'entorn i crea el client (service role)
  db/repositories.js            façana: lectura/escriptura de partides i grups; hidratació (repositories-supabase | -local)
  db/                           tv-sessions, hitster-soundtracks, hitster-hits
  game.js                       cartrons, vistes públiques (publicGame, amb `family`, `rounds` i `round` derivats de les rondes)
  rounds.js                     model de ronda comú a tots els jocs (startRound, currentRound, temporitzador)
  games-catalog.js              jocs, família (`family`), configuració, límits de jugadors i de playlist
                                (cada joc té `playlistLimits()`: `{max}` o `null` = sense límit)
  lyrics/                       lletres i sincronització
    lyrics.js                   lletres de LRCLIB amb cache i precàrrega seqüencial
    lrclib-client.js            client de LRCLIB: ritme, pausa en un 429, prioritats i User-Agent
    playback.js                 rellotge de reproducció per sincronitzar lletres
  spotify/                      integració amb Spotify
    client.js                   API de Spotify i reproducció (sense saber on es guarden les credencials)
    config.js                   scopes i redirect URI
    credentials.js              selector + credentials-common.js (lògica) i magatzems credentials-supabase.js / credentials-local.js
    secrets.js                  xifratge i signatura de l'state
public/                         index.html, js/ (mòduls ES, vegeu sota), service workers,
                                styles.css, manifests i service workers, playlists/, vendor/
  js/core/games.js              família d'un joc al client (familyOf, isHitster)
  js/admin/wizard.js + wizard/  assistent de creació: entrada + state, config, step1..3, lyrics-progress, ui
supabase/migrations/            esquema SQL, append-only
scripts/                        tests (`*-test.js`, descoberts per `node --test`; `helpers/`) i comprovacions (fixtures/: JSON de MusicBrainz usats pels tests)
tools/catalog-prep/             scripts Python i CSV font per generar el catàleg Hitster (no es desplega)
```

### Modes de funcionament (`BINGO_MODE`)

`server/mode.js` resol el mode una vegada en arrencar: `BINGO_MODE=local|supabase` (o l'àlies `simple`) o, si no hi és, `supabase` quan hi ha `SUPABASE_URL` i `local` si no; un valor invàlid atura l'arrencada. `GET /api/mode` el retorna.

El codi compartit (jocs, cartrons, lletres, playback, rutes de joc, `spotify/client.js`) no consulta el mode. Només ho fan aquestes costures, que són un selector amb una implementació per mode i que carreguen únicament la del mode actiu:

| Costura | Selector | Mode supabase | Mode local |
|---|---|---|---|
| Auth | `server/auth/organizer-auth.js` | `auth/supabase-auth.js` (Bearer + Supabase Auth) | `auth/local-auth.js` (usuaris i sessions a SQLite; `scrypt`, token opac amb hash) |
| Credencials Spotify | `server/spotify/credentials.js` | `spotify/credentials-supabase.js` (+ `spotify/secrets.js`) | `spotify/credentials-local.js` (mateixa lògica, magatzem SQLite; claus generades a `secrets.json` si falten) |
| Persistència | `server/db/supabase.js` / `repositories.js` | client de Supabase | sense client de Supabase: implementació local (`*-local.js`), amb **SQLite** (`db/sqlite.js`, `node:sqlite`) per a partides, lletres i sessions de TV |
| Rutes | `server/api.js` | `routes/auth.js` i `routes/spotify-credentials.js` | els mateixos; `register`/`login`/`logout` només en local |
| Front d'accés | `/admin-home.js` (servit per `server/http.js`) | `public/js/modes/supabase.js` (login + credencials; supabase-js es carrega a demanda) | `public/js/modes/local.js` (login i registre amb usuari/contrasenya; la pantalla comuna és `admin/organizer-home.js`) |

**Capa de dades.** `db/repositories.js` i `db/tv-sessions.js` són façanes que escullen en un sol punt `*-supabase.js` (si Supabase està configurat) o `*-local.js`; les exportacions són les mateixes. La implementació local manté els `Map` de `state.js` com a cache viva (els serveis muten les partides en lloc i després criden `saveGame`) i, només en mode local, escriu a SQLite (`db/sqlite.js`: partides, cache de lletres i sessions de TV, una fila JSON per entitat; a més, taules relacionals `users`, `sessions`, `spotify_credentials` i `spotify_connections`, esquema versionat amb `PRAGMA user_version`). En arrencar purga les partides acabades i les inactives des de fa 7 dies i carrega la resta. En mode supabase `sqlite.js` no es carrega mai; amb el mode supabase sense Supabase configurat (tests) l'estat és només en memòria. `node:sqlite` requereix Node 22.13 o superior (en menys, `sqlite.js` falla amb un missatge clar) i el mode local no és per a Vercel (sense disc persistent). Catàlegs Hitster personalitzats, playlists importades i grups continuen en memòria.

`ownerId` (identificador de l'organitzador) és opac per al codi compartit; les rutes l'obtenen amb `requireOrganizer(req, res, game?)`.

**Mode local.** `auth/local-auth.js` registra usuaris (`POST /api/auth/register`, alta tancada amb `BINGO_ALLOW_SIGNUP=0`), fa login (`/api/auth/login`, límit de 5 intents fallits per usuari i adreça cada 15 minuts) i tanca sessió; les contrasenyes es desen amb `scrypt` i sal, i els tokens de sessió (30 dies) només com a SHA-256. L'id d'usuari és l'`organizerId`: `games.hostId`, llistats i `requireOrganizer` funcionen com en supabase. Les credencials de Spotify (Client Secret i refresh token) es xifren amb AES-256-GCM i es desen per usuari a SQLite; `secrets.js` genera `SPOTIFY_TOKEN_ENCRYPTION_KEY` i `SPOTIFY_STATE_SECRET` a `secrets.json` (permís `0600`, al costat de la base) si falten a l'entorn. `@supabase/supabase-js` és una `optionalDependencies` que aquest mode no carrega mai. Amb `NODE_ENV=test` i `BINGO_TEST_AUTH_BYPASS=1` l'organitzador és `test-organizer`. Tests: `npm run test:local`, `test:supabase-mode` i `test:all`.

## Components i fluxos (model de jocs)

L'aplicació té **tres famílies de joc** (`family` a [games-catalog.js](../server/games-catalog.js)). Una família agrupa les variants que comparteixen flux, vistes i regles; el servidor i el client decideixen per família, mai amb llistes de tipus.

| Família | Tipus (`gameType`) | Jugadors | Màx. jugadors | Vistes pròpies |
|---|---|---|---|---|
| `bingo` | `bingo`, `discovery` | Bingo sí; Descobriment no | 40 | adaptador de TV `bingo`, consola d'admin comuna, cartró |
| `hitster` | `hitster-bso`, `hitster-hits` | sí | 10 | adaptador de TV `hitster`, `hitsterAdminView`, `renderHitsterPlayer` |

`family` viatja dins de cada partida pública (`publicGame`) i del catàleg (`GET /api/games/catalog`). Al servidor, `familyOf`, `isHitster`, `isHitsterCustom` i `maxPlayersFor` són al catàleg.

### Backend: capes

```text
routes/*  (HTTP, auth, permisos de TV)            només parseja i delega
   |
services/game-service.js  (façana)                cicle de vida comú: crear, entrar, heartbeat, pausar, revelar, tancar, extreure
   |   \__ FAMILIES[family] = { start, markCell, tick, timerRuns }     comportament propi de cada família
   |
services/{bingo,discovery,hitster/*}-service   regles de cada joc
   |
game.js (cartrons, publicGame)  rounds.js (rondes)  games-catalog.js (definicions)
   |
db/repositories.js  -->  repositories-supabase.js | repositories-local.js (+ sqlite.js)
```

Les dependències van en una sola direcció (`errors` ← `game-support` ← mòduls de joc ← façana), sense cicles de `require`. Els errors de domini són `GameError` (`fail(status, missatge, extra)`).

### Model de ronda (`server/rounds.js`)

Tots els jocs desen l'historial a `game.rounds[]` i la ronda actual és l'última. Una ronda té una forma única de cançó i el que és propi d'un joc va a `extra`:

```text
{ id, number, playlistNumber|null, song: { spotifyId, uri, title, artist, year, cover, durationMs },
  startedAt, status, deadlineAt?, timerPausedAt?, extra?: { hitster } }
```

`status` és l'única font de veritat del revelat, igual per a tots els jocs: `answering` (sense revelar), `revealed` i, a Hitster, `confirmed` (respostes validades i confirmades). Una ronda és revelada quan no és `answering`. Els clients el veuen com a `status` de cada ronda (`rounds[]` i `round`); la vista pública ja no porta cap `revealed` i tampoc es desa a la ronda ni a la partida. Les partides desades amb el format antic (`round.revealed`, `extra.hitster.status`, `game.revealed`) es normalitzen en carregar-les (`normalizeRoundStatus`).

- `startRound(game, {...})` afegeix la ronda i fixa `deadlineAt` si el joc té temps per cançó (`config.songSeconds`).
- `pauseRoundTimer` / `resumeRoundTimer` són el mateix mecanisme per a Hitster i per al compte enrere informatiu de Bingo i Descobriment.
- `publicGame` deriva `rounds` (historial) i `round` (l'actual) amb la mateixa forma per a tots els jocs: `id`, `number`, `playlistNumber`, `status`, `startedAt`, `deadlineAt`, `timerPausedAt` i `song` (nul per a la TV fins que la ronda és revelada; el jugador només rep `number`, `playlistNumber` i `status`). Les dades pròpies de Hitster van a `round.hitster`, i `hitster` a nivell de partida només porta `colors`, `correctColors` i `prepare`.
- Persistència: a Supabase, `games.rounds` (jsonb) només per recuperar partides obertes; la taula `draws` es va eliminar (`202612310003_drop_draws.sql`). Es buida en tancar la partida.

### Hitster: flux d'una ronda

Mòdul `services/hitster/rounds.js`. `startHitsterRound` posa un bloqueig per partida (`hitsterPrepareLocks`) i un estat `prepare` (`preparing` → `ready`/`failed`) i crida `prepareHitsterRound`, que es compon de:

```text
pickHitsterEntry        candidats (candidateEntries: catàleg BSO o playlist Custom), sense usades/descartades, fins a 10 a l'atzar
  └ resolveCustomCandidate   només Custom: catàleg confirmat o MusicBrainz; null = descartada (skipTrack);
                             temporary_error = fallback amb les dades de Spotify (`spotify-fallback`)
loadHitsterTrackMetadata     durada i portada de Spotify (2 intents)
buildHitsterExtra            pregunta, color, dificultat, `review` (Custom) -> round.extra.hitster
playSpotifySong + startRound reprodueix i desa la ronda (status `answering`)
```

Després: `answerHitster` (una resposta per jugador; `setAnswerResult` deixa coherents `validatedCorrect`, `validationStatus`, `status` i `correct`), `hitsterTick` (a cada lectura, pausa la cançó en arribar al `deadline`), `revealHitsterRound` (calcula la solució), `resolveHitsterAnswer` (l'organitzador valida les `pending`) i `confirmHitsterRound`. Les guardes comunes són `assertHitster` i `requireHitsterRound`.

### Fluxos principals

**Crear una partida.** El wizard envia `POST /api/games`. `createGame` resol el tipus: Hitster té creació pròpia; Bingo i Descobriment resolen la playlist (`resolvePlaylist`), validen la configuració i la mida (`definition.validate`/`validateSetup`), normalitzen `playlistDisplay` i creen la partida amb `createBingoGame` o `createDiscoveryGame`.

**Entrar i jugar.** `joinGame` → `touchParticipant` + `joinToken`; `heartbeat` i `markCell` passen per `assertParticipant`. `markCell` va al handler de la família.

**Llegir l'estat.** `getGameView` fa `syncPlayback` (només a la TV) i `familyHandlers(game).tick` (Hitster tanca la ronda per temps) abans de `publicGame(game, audience)`.

**Extreure (Bingo/Descobriment).** `drawSong` tria una cançó no usada, la reprodueix, llança la lletra en paral·lel, inicia una ronda i desa. **Pausar/represa:** `pauseGame`/`resumeGame` ordenen Spotify i, si `timerRuns(game)`, aturen el temps de la ronda.

### Afegir un joc nou

1. **Variant d'una família existent** (p. ex. un «Hitster X»): definir-lo a `server/games-catalog.js` amb `family`, `maxPlayers` si cal, `defaults`, `normalizeConfig` i `validate`. Hereta vistes i flux; només cal la creació si és diferent.
2. **Família nova**: afegeix-la al catàleg (`family`), una entrada a `FAMILIES` de `game-service.js` (`start`, `markCell`, `tick`, `timerRuns`), el mòdul `services/<joc>-service.js` (o `services/<joc>/`) i, al client, una vista a `ADMIN_VIEWS` (`admin/host.js`), un adaptador a `ADAPTERS` (`screen/screen.js`) i la vista de jugador a `player/card.js`.
3. Les regles van a un mòdul de joc, no a `routes/games.js`; afegeix els fitxers nous del client a les llistes dels service workers.
4. No tocar cap fitxer substituïble: així el joc arriba a l'altra versió amb un `git merge` sense conflictes.

## 2. Model de dades

```text
organizers 1──1 spotify_credentials
organizers 1──1 spotify_connections
organizers 1──N groups 1──N participants
groups     1──N games  1──N cards      (un cartró per game + participant)
games      1──N marks N──1 participants
song_lyrics                            (cache compartida entre partides)
tv_sessions N──1 games                 (vinculació de Smart TV)
hitster_soundtracks                    (catàleg de BSO, independent de les partides)
hitster_hits_tracks                   (catàleg pla de Hits, un registre per spotify_id)
```

`organizers.id` és el `auth.users.id` de Supabase Auth; el backend el crea o actualitza a cada petició autenticada.

| Taula | Contingut |
|---|---|
| `organizers` | Perfil de l'organitzador. |
| `spotify_credentials` | `client_id` en clar i `client_secret_encrypted` (AES-256-GCM). |
| `spotify_connections` | `refresh_token_encrypted`, `spotify_user_id` i *scopes*. |
| `groups`, `participants` | Sala i jugadors. `participants` té `join_token_hash` i `last_seen_at` (presència). |
| `games` | Estat, snapshot de la playlist, camps del cartró, `game_type`, `game_config`, `paused`, `playback` i `rounds` (jsonb: historial de rondes, només per recuperar partides obertes; s'esborra en tancar la partida). La columna `revealed` ja no s'escriu ni es llegeix; es conserva sense ús fins a una migració posterior. |
| `cards`, `marks` | Cartrons (JSON de caselles) i marques idempotents. |
| `song_lyrics` | Lletres LRC per cançó, incloent cache negatiu. |
| `tv_sessions` | Sessions de Smart TV: codi de vinculació, `secret_hash` (només el hash) i `game_id`. |
| `hitster_soundtracks` | Catàleg de Hitster BSO: `spotify_id` únic, pel·lícula o sèrie, any, directors i repartiment; `is_active` per desactivar sense esborrar. |
| `hitster_hits_tracks` | Catàleg pla de Hits: una cançó per `spotify_id` (títol, artista i tipus, any, dades de MusicBrainz); `is_active`. Les confirmades manualment (`manual_review` i `source_status = 'confirmed'`) tenen prioritat a Hitster Hits. Les taules `hitster_music_blocks_legacy` i `hitster_music_tracks_legacy` són còpies de seguretat de la migració cap al model pla. |

L'estat de les rondes de Hitster (ronda activa, cançons usades i descartades, colors correctes) viu a la partida (`game.hitster`) i es desa amb ella; la configuració del joc, a `game_config`.

**Invariants.** L'estat d'una partida és `lobby`, `playing` o `finished` (`selecting` existeix a la restricció de l'esquema però el codi actual no l'utilitza). Un nom és únic dins d'una sala (sense distingir majúscules). Un número de playlist no es pot extreure dues vegades en una partida. Les marques són úniques per partida, jugador i casella. Cançons i cartrons es guarden com a **snapshots JSON**: canviar la playlist original no altera partides existents.

**Seguretat de les files (RLS).** Totes les taules tenen RLS activada. Les d'organitzador tenen polítiques `auth.uid() = organizer_id`; `spotify_credentials` no en té cap, així que només hi accedeix el backend amb la secret key.

**Migracions.** Són *append-only* i s'apliquen per ordre de nom a l'SQL Editor (vegeu el README). No es reverteixen de manera destructiva.

## 3. Autenticació i autorització

- **Organitzador:** Supabase Auth (Google o correu i contrasenya) al navegador. El token d'accés es desa a `localStorage` (`bingo-organizer-access-token`) i s'envia com `Authorization: Bearer`. El backend el valida amb `supabase.auth.getUser(token)` (`authenticateOrganizer`).
- **Propietat de la partida:** `games.host_id`. Les accions de control comproven que l'usuari sigui l'amfitrió (403 si no).
- **Jugador:** sense compte. En entrar rep un **`joinToken` aleatori**; al servidor només es desa el seu **hash**. El token acompanya els `heartbeat` i `mark`; un `401` amb `code: participant_auth_required` indica que ha caducat o ha estat substituït (entrada posterior amb el mateix nom).
- **Smart TV:** no té sessió d'organitzador. En obrir `/smarttv` crea una sessió (`POST /api/tv/sessions`) i rep `sessionId`, un `secret` i un codi de 6 caràcters (sense `0 O 1 I L`, caduca als 10 min si no es vincula). L'organitzador el vincula amb `POST /api/games/:id/tv/pair`. La TV envia `X-TV-Session` i `X-TV-Secret`; el servidor només en desa el hash. El token només accepta `start`, `pause`, `resume`, `reveal`, `draw`, `lyrics/offset` i `hitster/round|resolve|validate|confirm`, sobre la seva partida (i `hitster/*` només a Hitster); la resta, 403. Es revoca quan la partida acaba o desapareix. **Autovinculació:** el botó «Monitor en aquesta pantalla» del panell fa `window.open('/smarttv?autopair=1')`; aquesta pestanya desa la sessió a `sessionStorage` (no trepitja la de `localStorage`) i envia el codi a `window.opener` amb `postMessage` (només al mateix origen); el panell comprova `origin` i `source` i crida `POST /api/games/:id/tv/pair`. Sense opener es comporta com una TV normal.
- **Rutes públiques:** pantalla TV, entrada de jugadors, `GET /api/games/:id?view=screen|player` i la consulta de grups.
- **Bypass de proves:** `NODE_ENV=test` + `BINGO_TEST_AUTH_BYPASS=1` salta l'autenticació. No s'activa a producció.

## 4. Spotify

### Credencials i xifratge

Cada organitzador té la seva pròpia app de Spotify. Les dades i la seva protecció:

| Dada | On | Protecció |
|---|---|---|
| `client_id` | `spotify_credentials` | en clar (no és secret) |
| `client_secret` | `spotify_credentials` | AES-256-GCM, clau `SPOTIFY_TOKEN_ENCRYPTION_KEY` |
| `refresh_token` | `spotify_connections` | AES-256-GCM, mateixa clau |
| access token | memòria del procés, per `organizer_id` | caduca; es renova 60 s abans |
| `state` d'OAuth | paràmetre de la URL | HMAC-SHA256, clau `SPOTIFY_STATE_SECRET`, caduca als 10 min |

Format xifrat: `v1.<iv>.<tag>.<dades>` en base64url (el prefix permet rotar la clau en el futur). Les dues claus són **obligatòries i sense fallback**: si en falta una, el backend falla amb un error explícit. El `client_secret` mai es retorna al navegador. Si un secret desat no es pot desxifrar (clau canviada), l'API respon 409 i demana tornar a introduir les credencials.

### Regles de coherència

- Un refresh token només és vàlid amb el `client_id` que l'ha emès: **canviar el `client_id` o esborrar les credencials elimina la connexió** i els access tokens en memòria.
- En desar credencials, el backend les **valida contra Spotify** (`client_credentials`) abans d'acceptar-les.
- La Redirect URI (`SPOTIFY_REDIRECT_URI`) és única i global; cada organitzador la registra a la seva app.

## 5. Fluxos

### 5.1 Alta de credencials i connexió amb Spotify

```text
Navegador                    Backend                          Spotify          Supabase
   | PUT /spotify/credentials  |                                  |                |
   |-------------------------->| valida (client_credentials) ---->|                |
   |                           |<-- ok / invalid_client ----------|                |
   |                           | xifra secret, upsert ----------------------------->|
   |<-- { configured, clientId } (sense secret)                                     |
   |                           |                                  |                |
   | POST /spotify/login       |                                  |                |
   |-------------------------->| signa state {organizerId,return} |                |
   |<-- { url } -- redirecció a accounts.spotify.com/authorize?client_id=<seu>      |
   |------------------------------ autoritza ------------------->|                |
   |<-- GET /api/spotify/callback?code&state --------------------|                |
   |-------------------------->| verifica HMAC i caducitat        |                |
   |                           | llegeix credencials de l'organitzador del state ->|
   |                           | intercanvia codi ------------->  |                |
   |                           |<-- access + refresh token -------|                |
   |                           | xifra refresh, upsert ---------------------------->|
   |<-- 302 a la ruta de retorn amb spotify_connected=1                             |
```

Si el `state` és invàlid o caducat, 400 sense intercanviar cap codi. Si Spotify retorna `error`, es redirigeix amb `spotify_error`. Si les credencials s'han esborrat durant el flux, es redirigeix amb `spotify_error=spotify_not_configured`.

### 5.2 Crear la partida

```text
POST /api/games { gameType, config, playlistId, ... }   (organitzador autenticat)
  -> valida config del cartró i els límits de playlist del joc (`playlistLimitsFor`; sense límit només cal ≥1 cançó)
  -> crea grup + partida en estat lobby, codi hexadecimal de 6 caràcters
  -> si la playlist és de Spotify, les cançons es carreguen en iniciar
  <- 201 { partida }
```

### 5.3 Entrada d'un jugador i presència

```text
Jugador                         Backend                              Supabase
  | POST /games/:id/join {name}   |                                       |
  |------------------------------>| normalitza nom, comprova unicitat/40  |
  |                               | crea participant, joinToken (hash) -->|
  |                               | si playing: genera cartró amb les     |
  |                               |   cançons ja extretes marcades        |
  |<-- { playerId, joinToken, cartró, vista jugador }                     |
  | POST /heartbeat (cada 10 s)   |                                       |
  |------------------------------>| verifica hash, last_seen_at = ara --->|
  |                                connectat = last_seen_at < 30 s
```

Una entrada posterior amb el mateix nom (partida `playing`) emet un `joinToken` nou que invalida l'anterior.

### 5.4 Inici i extracció de cançons

```text
POST /start  : 400 si no hi ha cap jugador connectat; 409 si ja és playing
               carrega les cançons de Spotify si cal; genera cartró als que no en tenen;
               estat -> playing

POST /draw   : tria a l'atzar una cançó no extreta
               Spotify: usa el dispositiu triat (game.deviceId) si és disponible i no restringit; si no, el dispositiu actiu
               (i la resposta porta playbackWarning); la reprodueix. Si la llista és buida, reintenta (3 cops,
               700 ms); si el play dona 404 (dispositiu adormit), hi transfereix la reproducció i ho repeteix 1 cop
               afegeix una ronda (`startRound`, status = `answering`), paused = false, reinicia el rellotge de playback
POST /reveal : la ronda actual passa a `revealed`  (la TV ja en mostra les dades)
POST /pause, /resume : ordre a Spotify (al dispositiu triat, amb el mateix fallback) + actualitza paused i el rellotge
POST /device : { deviceId } tria el dispositiu de Spotify (null = automàtic); 400 si no és al llistat o és restringit;
               es desa a game_config.deviceId; la TV no el pot canviar (403)
```

Les vistes filtren la informació: `view=admin` (només l'amfitrió) veu tot; `view=screen` només les cançons revelades; `view=player` només els `playlistNumber`. Mai s'exposen els tokens ni la presència interna.

### 5.5 Marcar el cartró

```text
POST /mark { cellId }  -> verifica token -> si la casella existeix i té cançó: alterna la marca (idempotent)
                          404 si no existeix o és buida; 409 si la partida està finished
```

### 5.6 Lletres sincronitzades

```text
Quan una cançó es revela (o sempre, segons el mode):
  GET /games/:id/lyrics  -> busca a la cache song_lyrics; si no hi és, demana a LRCLIB
                            (cache negatiu 7 dies si no en troba)
Sincronització: el servidor desa l'inici de la cançó i el temps en pausa (games.playback);
                el TV calcula la línia activa amb elapsedMs; cada ~12 s es corregeix amb la
                posició real de Spotify; l'admin pot ajustar ±0,5 s (offset, màx ±10 s).
```

### 5.6 ter Hitster (BSO i Custom)

Dos tipus de joc (`hitster-bso`, `hitster-hits`) que comparteixen la mecànica (rondes, taulell 5×5, marcatge i playback) a `services/hitster/`. Els gestionen la mateixa vista d'administració, pantalla i jugador al frontend (`hitsterAdminView`, l'adaptador `adapters/hitster.js` de la TV i `renderHitsterPlayer`). Configuració: `difficulty` (`basic`|`expert`) i `songSeconds` (1–600, 25 per defecte); cap dels dos té límit de cançons de playlist.

| Tipus | Font de cançons | Creació |
|---|---|---|
| `hitster-bso` | `hitster_soundtracks` actives (totes) | `createHitsterGame` |
| `hitster-hits` | playlist de Spotify de l'organitzador | `createHitsterHitsGame` |

```text
POST /hitster/round    : 409 si no és playing o ja hi ha una ronda `answering`
                         tria fins a 10 candidates no usades/descartades; color a l'atzar
                         Custom: MusicBrainz verifica cada candidata (`musicbrainz-service`); si no hi ha
                         coincidència fiable, es descarta (skippedTrackIds) i prova la següent; 503 si cap ho és
                         reprodueix la cançó des d'un punt aleatori (hitsterStartOffset) i fixa el `deadline`
POST /hitster/answer   : jugador (joinToken); una resposta per ronda (409 si repeteix o és fora de temps);
                         si ja han respost tots els `requiredPlayerIds`, tanca la ronda a l'acte
GET  /games/:id        : cada consulta executa `hitsterTick`: tanca la ronda si ha arribat el `deadline`
                         (el tancament, per temps o anticipat, pausa Spotify i calcula la solució)
POST /hitster/resolve  (alias /validate): l'organitzador valida una resposta (`pending`) un cop acabada la ronda
POST /hitster/confirm  : confirma la ronda ja resolta (estat `confirmed`)
POST /hitster/ledger   : l'organitzador ajusta el resum de colors encertats d'un jugador (ajuda per revisar
                         una línia anunciada; no modifica les caselles)
POST /mark {cellId, marked} : marcatge lliure (flux per confiança): només exigeix partida en joc i casella
                         existent i no buida; no valida color, resposta ni línia
```

- **Preguntes** (`hitsterQuestion`, `hitsterMusicQuestion`, `hitsterExpertQuestion`): a BSO, tipus/sèrie, abans/després del 2000, dècada, títol i any (a Basic, títol i any queden `pending`); a musical i Custom, tipus d'artista, abans/després del 2000, any amb marge (±4/±2 a Basic, ±3 a Expert), dècada i, a Expert, títol exacte, any exacte i artista. Les respostes sí/no i numèriques es validen al servidor; les de text queden `pending`.
- **Guanyadors.** El sistema no els detecta ni els desa: l'organitzador compara el taulell del jugador amb el resum de colors encertats (`game.hitster.correctColors`, visible només a administració i TV) i tanca la partida amb `POST /close`.
- **MusicBrainz** (`services/musicbrainz-service.js`): cua d'una sola petició amb separació mínima d'1 s (`MUSICBRAINZ_MIN_INTERVAL_MS`, mai per sota d'1000), 3 intents amb *backoff*, descarta versions alternatives (remix, live, acústic...) i tria l'any més antic. El `User-Agent` porta el correu de l'organitzador (ofuscat als logs). **La cache és un `Map` en memòria del procés**: a Vercel és per instància i es perd en un fred, amb el cost d'unes consultes addicionals.
- **Alta guiada de BSO.** El botó «+» de `/settings` (`public/js/admin/bso-import.js`) demana un ID, URI o URL de cançó de Spotify i fa servir `GET /api/hitster/soundtracks/lookup` (cançó amb àlbum i popularitat, consulta per defecte i entrada existent), `GET .../tmdb/search?query=` i `GET .../tmdb/details?type=&id=` (`services/tmdb-service.js`: títol en-US, títol localitzat es-ES, any, directors o creadors, 5 actors i `poster_path`). L'organitzador ha de tenir Spotify connectat. Desar reutilitza `POST` o, si la cançó ja existia, `PATCH :id`. `poster_path` (ruta parcial de TMDB) es desa a `hitster_soundtracks`; la solució de la ronda exposa `posterUrl` (`w342`) i la TV la mostra al panell d'informació amb l'atribució obligatòria de TMDB. Per a les entrades anteriors: `python3 tools/catalog-prep/backfill_poster_paths.py [--apply]` (simulacre per defecte). Les partides ja creades guarden una còpia de la cançó i no mostraran pòster.
- **Lletra a Hitster.** Hits i BSO mostren la lletra a la TV amb mode fix `after-reveal` (sense camp `lyrics` ni casella al wizard) un cop revelada la ronda. A BSO, un botó de la barra de controls de la TV vinculada alterna la informació de la pel·lícula amb la lletra (canvi de vista local, sense acció al servidor). La lletra es desa a `song_lyrics` amb clau `spotify:<spotify_id>` a tots els jocs (només una cançó sense id, de les playlists locals, cau a artista i títol), i `song.lyricsArtist` és l'artista real de Spotify perquè a BSO `song.artist` és el títol de l'àlbum. Si no hi ha resultat per títol i artista, Hitster prova només per títol exigint títol idèntic i durada dins de 5 s. El catàleg BSO es precarrega amb `python3 -I tools/catalog-prep/backfill_lyrics.py [--apply] [--limit N]` (simulacre per defecte; necessita `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `SUPABASE_URL` i `SUPABASE_SECRET_KEY`; salta les que ja tenen registre, també les sense lletra, que amb `--retry-missing` es tornen a cercar; informa de les dubtoses i no les escriu). Els registres amb clau `spotify:` no caduquen, ni els sense lletra; els de clau per artista i títol caduquen als 7 dies, i l'alta guiada en cerca la lletra en segon pla en desar una entrada nova (`server/lyrics/bso-lyrics.js`). Proves de la lògica de coincidència: `python3 -I tools/catalog-prep/test_backfill_lyrics.py`. **Revisió manual a Settings (`/settings`, catàleg BSO).** El llistat `GET /api/hitster/soundtracks` afegeix a cada entrada `lyrics` (`found`, `not_found` o `pending`, una sola consulta a `song_lyrics`) i `lyricsSource` (`manual` si l'ha triada una persona), i admet el filtre `?lyrics=`. Les dubtoses que el script no escriu surten com a `pending`. Per entrada i només per a l'organitzador: `GET /:id/lyrics` (estat i previsualització), `GET /:id/lyrics/search?track=&artist=` (candidats de LRCLIB pel client amb limitador; 429 si LRCLIB limita), `PUT /:id/lyrics` amb `{lrclibId}` (el servidor torna a llegir la lletra de LRCLIB pel seu id, no es fia del client) `{status:'not_found'}` o `{status:'instrumental'}` (es desa com a `not_found` amb `source: 'instrumental'`, perquè la columna `status` només admet `found`/`not_found`; no es torna a cercar mai, ni amb `--retry-missing`), i `DELETE /:id/lyrics`; les escriptures porten `source: 'manual'`. La UI és `public/js/admin/bso-lyrics-review.js` (botó «Letra» de cada fila).
- **Reproducció a Settings.** Cada fila dels catàlegs té un botó Play/Pausa (`public/js/admin/track-player.js`) que crida `POST /api/spotify/play-track` (`{ spotifyId }`: ID, URI o URL) i `POST /api/spotify/pause`. La cançó sona sencera al dispositiu actiu de l'organitzador (o al primer disponible) amb `findDevice` i `playOnDevice`, com a les partides; errors: 401 `spotify_auth_required`, 409 `spotify_no_device`, 400 si el codi no és vàlid. No hi ha sondeig: si la cançó s'acaba, el botó queda en Pausa fins que es prem. Reproduir interromp el que soni al dispositiu.
- **Catàlegs.** `routes/hitster-soundtracks.js` (`GET`, `GET :id`, `POST`, `POST import`, `PATCH :id`) i `routes/hitster-hits.js` (`GET tracks`, `POST import` amb un array pla de cançons, `PATCH tracks/:id`) exigeixen organitzador. La importació és atòmica (tot o res) i les entrades es desactiven en lloc d'esborrar-se. Es mantenen des de `/settings` i `/settings/hits`.

### 5.7 Finalitzar i recuperar

```text
POST /close : només l'amfitrió -> pausa Spotify (si falla, continua) -> estat finished
              jugadors i TV ho veuen al següent polling i mostren "Partida finalitzada"
GET  /api/games : llista les partides `playing` de l'organitzador (per recuperar-les)
```

## 6. API

| Àrea | Ruta | Accés |
|---|---|---|
| Salut | `GET /api/health`, `GET /api/mode`, `GET /api/network` | públic |
| Auth | `GET /api/auth/config`, `GET /api/auth/me` | públic / Bearer |
| Grups | `POST /api/groups` · `GET /api/groups/:id`, `POST /api/groups/:id/members` | organitzador · públic |
| Partides | `GET /api/games`, `GET /api/games/catalog`, `POST /api/games` | organitzador |
| Estat | `GET /api/games/:id?view=admin\|screen\|player` | `admin`: amfitrió; resta públic |
| Control | `POST /api/games/:id/` `start`, `draw`, `pause`, `resume`, `reveal`, `playlist`, `device`, `close` | amfitrió (la TV vinculada: `start`, `pause`, `resume`, `reveal`, `draw`) |
| Cançons | `GET /api/games/:id/songs` | públic |
| Jugador | `POST /api/games/:id/` `join`, `heartbeat`, `mark` | públic / token de jugador |
| Hitster | `POST /api/games/:id/hitster/` `round`, `resolve` (`validate`), `confirm`, `ledger` · `POST .../hitster/answer` | amfitrió o TV · jugador (token) |
| Catàlegs Hitster | `/api/hitster/soundtracks` i `/api/hitster/hits/tracks\|import` | organitzador |
| Smart TV | `POST /api/tv/sessions`, `GET /api/tv/sessions/:id` · `POST /api/games/:id/tv/pair` | públic (secret de TV) · amfitrió |
| Lletres | `GET /api/games/:id/lyrics`, `POST .../lyrics/prefetch`, `POST .../lyrics/offset` | públic / amfitrió |
| Playlists | `GET /api/playlists`, `POST /api/playlists/import` | públic / organitzador |
| Spotify | `GET /api/spotify/status`, `GET .../playlists`, `GET .../devices`, `GET\|POST .../login`, `PUT\|DELETE .../credentials`, `POST .../sync-playlist` | organitzador |
| Callback | `GET /api/spotify/callback` (també `/callback`) | públic, protegit pel `state` |

Les rutes d'API desconegudes responen 404 `Ruta no trobada`. Els errors de validació són JSON `{ error, code? }`.

## 7. Frontend

- **Una sola aplicació de mòduls ES** (`public/js/`, carregada amb `<script type="module" src="/js/main.js">`, sense *bundler*) que decideix la pantalla a partir de la ruta i els paràmetres (`/admin`, `/admin/mobile`, `/player`, `/smarttv`, `/settings`, `/settings/hits`, `?screen=`, `?admin=`, `?setup=`, `?new=1`). Estructura de `public/js/`: `main.js` (arrencada i enrutament), `core/` (`env`, `api`, `auth`, `dom`, `state`, `pwa` i `format`, que és pur i es prova amb `node --test`), `core/games.js` (família d'un joc), `admin/` (`settings`, `host`, `hitster-admin`, `home-links`, i l'assistent `wizard.js` amb els seus mòduls a `wizard/`), `screen/` (`screen` tria el joc; `shell` és la TV comuna de Bingo, Descobriment i Hitster, amb `adapters/bingo` i `adapters/hitster`, i les peces `lobby`, `song-card`, `played-grid`, `lyrics-zone` i `tv-controls`; `smarttv`, `pairing`), `player/` (`mobile`, `card`, `hitster-player`, `scan-qr`, `song-panel`), `device-selector.js`, `lyrics-prefetch.js` i `modes/` (el servidor serveix el del mode actiu com a `/admin-home.js`; s'hi registra a `core/auth.js`). Els imports són absoluts (`/js/...`) perquè el mode s'executa des de la URL `/admin-home.js`. Les dependències van en una sola direcció (`core` ← vistes ← `main`) i no hi pot haver cicles: ho comprova `scripts/frontend-modules-test.js`, que també verifica que cada import existeix i que els *service workers* precarreguen tots els mòduls (en afegir-ne un, cal afegir-lo a les llistes d'`admin-sw.js` i `player-sw.js`).
- **TV comuna** (`public/js/screen/shell.js`): pinta l'estructura (zona superior, zona inferior, columna dreta, botons) i tot el que és igual a Bingo, Descobriment i Hitster —sala d'espera, botó d'inici, fitxa de la cançó revelada, sondeig d'1 s—. Cada joc és un **adaptador** (`adapters/bingo.js`, `adapters/hitster.js`) que diu què mostra a la zona superior abans de revelar (`prompt`), les dades de la fitxa (`solution`), la zona inferior (`extraHtml`/`refresh`) i la columna dreta durant la partida (`sideHtml`/`paintSide`), i el seu `profile` per als botons: endpoints de cada acció (`actions`), fase (`phase`), botó d'inici i estat dels botons (`controlState`). `tv-controls.js` és genèric: executa l'acció que indica el perfil. Descobriment no té sala d'espera real (la partida comença en `playing`): la fase d'espera és «encara no ha sortit cap cançó» i «Començar» fa el primer `draw`. Per afegir un joc cal escriure un adaptador.
- **Despatx per família al client.** El client no té llistes de tipus: `familyOf(game)` (`core/games.js`) tria la vista a tres registres: `ADMIN_VIEWS` (`admin/host.js`: `hitster`; Bingo i Descobriment són la consola comuna), `ADAPTERS` (`screen/screen.js`: `hitster`, `bingo`) i `player/card.js` (Hitster o cartró de Bingo).
- **Assistent de creació** (`admin/wizard.js` + `admin/wizard/`). L'entrada carrega el catàleg (o la partida existent) i encadena els passos a través d'un objecte `nav`; els passos no s'importen entre ells. `state.js` (estat `w` i `isHitster`, `isDiscovery`...) i `config.js` (valors per defecte, validació per joc, configuració de la petició) són purs i es proven sols (`scripts/wizard-form-test.js`). `step1.js` (joc i configuració), `step2.js` (catàleg Hitster BSO o playlists; `createRoom` comú), `step3.js` (sala preparada, recap i inici), `lyrics-progress.js` i `ui.js` (marc i `json`).
- **Polling** (`setInterval`) amb intervals de 0,5 a 1,8 s segons la pantalla: control, TV, jugador i sala d'espera. Els jugadors envien un heartbeat cada 10 s.
- **QR** de sala generat al navegador (cap codi surt cap a serveis externs). Escàner amb la càmera, només en HTTPS o `localhost`.
- **PWA.** Dues PWA independents dins del mateix domini: Player (`/player`) i Admin mòbil (`/admin/mobile`). Cadascuna té manifest (`*.webmanifest`), service worker (`*-sw.js`) i icones (`public/icons/`). `setupPwa()` afegeix el manifest i registra el service worker només en aquestes rutes; a `/admin` els treu. Els service workers fan **xarxa primer amb caché de reserva** i **mai guarden `/api/*`**, de manera que l'estat de la partida no es serveix antic. Per forçar una neteja, s'incrementa el nom de la caché (`bingo-player-shell-vN`, `bingo-admin-shell-vN`).

## 8. Configuració

| Variable | Ús | Notes |
|---|---|---|
| `BINGO_MODE` | Mode de funcionament | `local` (àlies `simple`) o `supabase`; per defecte `supabase` si hi ha `SUPABASE_URL`. |
| `BINGO_ALLOW_SIGNUP` | Alta d'usuaris al mode local | Activada per defecte; `0` o `false` la tanca. |
| `PORT` | Port del servidor local | 3000. |
| `BINGO_SQLITE_PATH` | Fitxer SQLite del mode local | Per defecte `data/bingo.sqlite` (`:memory:` amb `NODE_ENV=test`); al Docker, `/data/bingo.sqlite`. |
| `MUSICBRAINZ_MIN_INTERVAL_MS` | Separació mínima entre peticions a MusicBrainz | Opcional; mínim i per defecte 1000. |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | Client i backend | La clau pública es serveix a `/api/auth/config`. |
| `SUPABASE_SECRET_KEY` | Només backend | S'accepta també `SUPABASE_SERVICE_ROLE_KEY`. |
| `SPOTIFY_TOKEN_ENCRYPTION_KEY` | Xifratge de secrets | Obligatòria i **estable**. |
| `SPOTIFY_STATE_SECRET` | Signatura del `state` d'OAuth | Obligatòria; es pot canviar sense perdre dades. |
| `TMDB_API_KEY` | Clau de TMDB per a l'alta guiada del catàleg BSO | Opcional; clau v3 o token v4. Només al servidor; sense ella l'alta guiada respon 503 `tmdb_not_configured`. |
| `SPOTIFY_REDIRECT_URI` | Redirect URI d'OAuth | Única i global. |
| `BINGO_MAX_PLAYLIST_SONGS` | Topall de playlist **del Bingo** | Per defecte 90: se'n trien a l'atzar. No hi ha mínim (el valida la graella). La resta de jocs no tenen límit. |
| `BINGO_NUM_ROWS`, `BINGO_NUM_COLUMS`, `BINGO_NUMBERS_PER_ROW` | Valors per defecte del cartró | 3, 9 i 5. |
| `LRCLIB_BASE_URL` | LRCLIB alternatiu | Opcional (tests). |
| `LRCLIB_MAX_PER_MINUTE` | Màxim de peticions a LRCLIB per finestra d'un minut | Opcional, 60 (LRCLIB admet ~90). |
| `LRCLIB_MIN_INTERVAL_MS` | Separació mínima entre peticions a LRCLIB | Opcional, 300. |
| `LOG_LEVEL` | Nivell de log | `debug`, `info` (per defecte), `warn`, `error` o `silent`. Amb `NODE_ENV=test` el per defecte és `silent`. |
| `LOG_FORMAT` | Format de log | `json` o `pretty`. Per defecte `json` a producció/Vercel i `pretty` en local. |
| `LRCLIB_CONTACT` | Contacte (URL o correu) per al `User-Agent` | Opcional; per defecte no s'envia cap contacte. |

En local es llegeixen de `.env` o `config.env`. A Vercel, de les variables d'entorn (Preview i Production).

### Límits de LRCLIB

Totes les peticions a LRCLIB passen per `server/lyrics/lrclib-client.js`: un sol worker (mai dues peticions alhora), un màxim per finestra mòbil d'un minut i una separació mínima. La lletra de la cançó que sona (extracció i TV) té prioritat sobre la precàrrega. Si LRCLIB respon 429, es respecta `Retry-After` (+ fins a 30 % de jitter) i es pausen totes les peticions; la lletra de la cançó que sona es reintenta fins a 2 cops, mentre que la precàrrega s'abandona i es reporta com a `rateLimited` amb `retryAfterMs`, perquè el wizard esperi i continuï. Un 429 no es desa a la cache ni es confon amb «sense lletra». La precàrrega processa 3 cançons per lot, una per una, amb un pressupost de 8 s per petició HTTP.

### Logging

Tot el logging passa per `server/logger.js` (sense dependències): una línia per esdeveniment a **stdout**, amb `ts`, `level`, `event` i camps estructurats; mai a fitxer.

```js
const log = require('../logger');
log.info('game.created', { gameId, gameType });
const glog = log.child({ gameId, gameType }); // camps fixos per a tots els esdeveniments
glog.warn('player.join_rejected', { reason: 'name_taken' });
```

- `event` és un identificador estable (`domini.accio`), no una frase; el detall va en camps.
- Cada petició HTTP rep un `requestId` (via `AsyncLocalStorage`) que el logger afegeix sol a les línies que s'hi emeten, i la resposta 500 el retorna.
- `http.request` registra mètode, ruta sense querystring, estat i durada: `debug` per a estàtics, polling 2xx i `heartbeat`; `warn` per a 4xx; `error` per a 5xx.
- Els secrets no s'escriuen mai: els camps amb noms acabats en `password`, `token`, `secret`, `authorization`, `apikey`, `cookie` o `email` surten com `[redacted]` a qualsevol profunditat, i els missatges d'error es netegen de `Bearer …`, `access_token=…`, etc. Mai es passa `req`/`res` sencers al logger.
- Es registren `playerName`, ids d'usuari i d'organitzador, i el nom d'usuari de login al mode local; mai correus.
- Els errors de programació (`TypeError`, `ReferenceError`, `RangeError`…) responen `500` «Error intern» i es registren amb stack; la resta d'errors conserven el seu estat/missatge i es registren com a `warn`.

Catàleg d'esdeveniments (camps a part dels comuns `ts`, `level`, `event`, `requestId`; els de partida porten sempre `gameId` i `gameType`):

| Àrea | Esdeveniments |
|---|---|
| HTTP | `http.request` (mètode, ruta, estat, durada), `http.error` |
| Auth | `auth.register`, `auth.login`, `auth.login_failed`, `auth.login_blocked`, `auth.logout`, `auth.token_rejected` (Supabase), `auth.unauthorized`, `auth.forbidden` |
| Partida | `game.created`, `game.started`, `game.paused`, `game.resumed`, `game.closed`, `game.playlist_changed`, `game.device_changed`, `game.spotify_pause_failed` |
| Jugadors | `player.joined`, `player.reconnected`, `player.join_rejected` (`reason`: `name_taken`, `game_full`, `invalid_token`, `unknown_player`), `card.generated` (`origin`: `start`, `late_join`) |
| Cançons | `song.drawn`, `song.revealed`, `song.play_failed` |
| Hitster | `hitster.round_prepared`, `hitster.round_failed`, `hitster.answer`, `hitster.answer_validated`, `hitster.round_deadline`, `hitster.round_revealed`, `hitster.round_confirmed`, `hitster.data_edited`, `hitster.data_confirmed`, `hitster.metadata_unavailable` |
| TV | `tv.paired`, `tv.pair_failed`, `tv.action_rejected` |
| Integracions | `external.error`, `external.rate_limited`, `external.retry` (a `warn`); `external.request`, `external.token_refreshed`, `spotify.*` i `musicbrainz.*` (a `debug`) |

## 9. Seguretat: resum

- Secrets i claus només al backend; `config.env` ignorat per git; `deploy:check` valida l'entorn sense mostrar-lo.
- Credencials i refresh tokens xifrats (AES-256-GCM); `state` d'OAuth signat amb HMAC, amb caducitat i comparació en temps constant.
- `spotify_credentials` amb RLS sense polítiques; `npm run test:supabase` comprova que la clau pública no les pot llegir.
- Tokens de jugador desats només com a hash; vistes de partida filtrades per audiència.
- A Vercel, capçaleres `X-Content-Type-Options: nosniff` i `Referrer-Policy: strict-origin-when-cross-origin` a tot el lloc.

## 10. Proves

| Prova | Cobreix |
|---|---|
| `test:smoke`, `test:finished`, `test:late-join` | Flux complet de partida, final i entrada tardana (en memòria) |
| `sqlite-store`, `repositories-exports`, `local-persistence` (`test:sqlite`, `test:local-persistence`) | Magatzem SQLite (migracions, purga), superfície dels repositoris i supervivència de partida, jugador, TV i lletres a un reinici (mode local), amb la purga de partides acabades i de sessions de Karaoke antigues |
| `test:wizard`, `wizard-form` | Configuració i validació del cartró (servidor); estat, valors per defecte i validació del formulari de l'assistent (client, sense DOM) |
| `test:lyrics` | Lletres amb un LRCLIB simulat |
| `test:lrclib-client` | Ritme, 429, reintents, prioritats i User-Agent amb rellotge fals |
| `test:lyrics-limits` | Un 429 no es desa a la cache; precàrrega seqüencial, pressupost i pausa |
| `test:lyrics-prefetch` | Bucle de precàrrega del wizard |
| `test:persistence` | Reconstrucció de partides amb un **Supabase real**; `npm test` el salta |
| `test:auth` | Rutes protegides sense sessió |
| `test:spotify-secrets`, `test:spotify-credentials` | Xifratge, `state`, credencials per organitzador i aïllament (Supabase i Spotify simulats) |
| `test:spotify-playback` | Reintents en trobar dispositiu, transferència en 404 i dispositiu triat amb fallback (Spotify simulat) |
| `test:device` | Llistat i tria de dispositiu, persistència, avís de fallback i permisos de la TV |
| `test:mode`, `test:local-mode`, `test:local-accounts` | Selecció de `BINGO_MODE` (amb l'àlies `simple`); mode local en procés real (usuaris persistents, claus 0600, alta tancada, sense supabase-js) i en procés (registre, login, sessions, límit d'intents, propietat de partides, credencials xifrades per usuari) |
| `test:playlist-limits` | Rang de cançons per joc |
| `test:discovery` | Joc Descobriment |
| `test:tv-sessions`, `test:smarttv` | Vinculació de Smart TV i permisos limitats del token |
| `test:hitster-soundtracks`, `test:hitster-bso` | Catàleg i partida Hitster BSO |
| `test:hitster-hits-catalog`, `test:hitster-hits-questions` | Catàleg pla de Hits i preguntes de Hitster Hits (fixtures a `scripts/fixtures/`) |
| `frontend-modules` (imports, cicles i assets dels service workers), `frontend-format` (helpers purs del frontend), `hitster-bso-domain`, `hitster-screen`, `hitster-round-completion`, `hitster-hits`, `musicbrainz-service` (sense script `npm` propi; s'executen amb `npm test` o `node scripts/<nom>-test.js`) | Regles del domini, QR del lobby, tancament de ronda, Hitster Hits i MusicBrainz |
| `test` (`test:all`), `test:local`, `test:supabase-mode` | Executa tots els `scripts/**/*-test.js` amb `node --test` (en paral·lel, un procés per fitxer) per mode, amb les variables de Supabase buides. Els tests d'un sol mode es salten sols als altres (`scripts/helpers/only-mode.js`). Cada test fa servir un port propi: no repeteixis ports als tests nous |
| `test:vercel-health` | Function de salut |
| `test:supabase`, `deploy:check` | Esquema real de Supabase i variables de desplegament |

### Qualitat de codi

- `npm run lint` (ESLint, configuració plana a `eslint.config.js`): regles recomanades; `public/vendor/` i `tools/` s'ignoren. Fa fallar l'execució només amb **errors**; el que hi havia al codi existent és de nivell `warn`.
- **Línia base de `warn`: 21** (11 `no-unused-vars`, 9 `no-useless-assignment`, 1 `no-regex-spaces`). `no-undef` és un error al frontend. Cal que la línia base no augmenti.

### Integració contínua (GitHub Actions)

`.github/workflows/ci.yml` s'executa a cada *push* a `main` i a cada *pull request* amb Node 22:

| Job | Què fa |
|---|---|
| `lint` | `npm run lint` i `npm run format:check` |
| `test` | `npm run test:local` i `npm run test:supabase-mode` (matriu), i falla si passen menys de 39 fitxers de test (evita perdre'n per error) |
| `deploy-check` | `npm run deploy:check` amb valors **fictius**: només valida que existeixen `vercel.json`, `api/index.js` i `public/index.html` i que la configuració té la forma esperada. **No comprova les variables reals de Vercel**; això es verifica a la Preview. |

Els tests de CI no fan servir cap base de dades: el mode Supabase s'executa amb Supabase simulat i `persistence-test.js` (que necessita un Supabase real) es salta. `npm run test:supabase` i `test:persistence` són manuals.

### Tipus (`checkJs`)

`npm run typecheck` (`tsconfig.json`: `checkJs`, `noEmit`, `strict: false`, sobre `server/` i `api/`) **no és a CI**: dona **50 errors**, tots de tipus inferit a partir de JavaScript sense anotacions (p. ex. un paràmetre amb valor per defecte `true` comparat amb `'all'`, o un `require` condicional segons el mode), cap error real de lògica. Es manté com a script manual i el recompte és la línia base; s'activarà a CI quan es redueixi amb anotacions JSDoc.

## 11. Limitacions conegudes

- **Polling:** latència d'uns pocs segons i més càrrega que *websockets*; Supabase Realtime és la millora prevista.
- **Access tokens a memòria:** en un entorn *serverless* cada instància té el seu; el cost és un refresh addicional, mai un error.
- **Spotify:** es controla el dispositiu triat a la partida (per defecte, l'actiu de l'organitzador); l'API no retorna lletres; les apps en mode desenvolupament limiten els usuaris.
- **Sense validació de guanyador** al servidor.
- **Una sola clau de xifratge:** si es perd, cal tornar a introduir credencials i reconnectar; no hi ha rotació automàtica (el format `v1` la deixa preparada).

## 12. Desplegament i rollback

1. Importar el repositori a Vercel i definir les variables d'entorn a Preview i Production (apartat 8). `npm run deploy:check` valida les variables i els fitxers sense mostrar cap secret.
2. Aplicar les migracions de Supabase **abans** de provar la Preview.
3. Desplegar la Preview i comprovar `/api/health`.
4. Registrar la Redirect URI de Preview a l'app de Spotify, i provar login, OAuth i una partida completa.
5. Repetir amb les variables, el domini i la Redirect URI de Production.

Les migracions són *append-only*: si un desplegament falla, es torna al *deployment* anterior des de Vercel i **no** es reverteixen migracions de manera destructiva. El servidor local (`npm start`) continua disponible.

**Redirect URLs de Supabase Auth:** `https://<projecte>.vercel.app/` i, per a l'administració des del mòbil, `https://<projecte>.vercel.app/admin/mobile`. La Redirect URI de Spotify és `https://<projecte>.vercel.app/api/spotify/callback`.

### Límits de playlist per joc

`GET /api/spotify/playlists` retorna totes les playlists amb ≥1 cançó (igual per a tots els jocs). El catàleg públic exposa `playlistLimits` (`{max}` al Bingo) i l'assistent mostra l'avís del topall al pas 2. Al Bingo el màxim retalla: si la playlist té més cançons que `BINGO_MAX_PLAYLIST_SONGS`, `sampleSongs` (`server/spotify/client.js`) en tria el màxim a l'atzar en carregar les cançons a la partida, una sola vegada, i es desa amb la partida. No hi ha mínim fix: la graella (`bingoValidate`) exigeix les cançons necessàries. La importació per URL no aplica cap rang; el validen la creació i l'inici de la partida.


## Migració del catàleg de Hits a taula plana

La migració elimina `hitster_music_blocks` i la columna `block_id`; `hitster_music_tracks` passa a tenir `spotify_id` únic. Per cada `spotify_id` es conserva la cançó confirmada manualment; si cap ho està, la d'actualització més recent. Les taules originals es renomenen a `*_legacy` (no s'esborren).

- **SQLite (mode local):** s'aplica sola en obrir la base (migració numerada a `server/db/sqlite.js`). Abans, copia `data/bingo.sqlite`. Rollback: tancar el servidor, restaurar la còpia i tornar al codi anterior.
- **Supabase:** aplicar `supabase/migrations/202612310001_hitster_hits_flat.sql` i desplegar el codi nou immediatament (el codi vell espera `block_id` i fallaria). Si el recompte de cançons no coincideix amb els `spotify_id` distints, la migració avorta i no canvia res. És idempotent. Rollback manual: eliminar `hitster_music_tracks` i renombrar les `_legacy` al nom original (recreant els índexs i triggers originals).
- Les taules `_legacy` s'eliminaran en una migració posterior, un cop validat.
- Les partides `hitster-music` ja desades es conserven però no es poden jugar; no es poden crear de noves.

## Canvi de nom de Hitster Custom a Hitster Hits

El tipus de joc `hitster-custom` passa a dir-se `hitster-hits`, la taula `hitster_music_tracks` a `hitster_hits_tracks` i les rutes `/api/hitster/music/*` i `/settings/music` a `/api/hitster/hits/*` i `/settings/hits`. El valor intern `kind: 'music'` de les rondes desades no canvia (descriu la forma de la pregunta, no el joc).

- **Compatibilitat:** `canonicalGameType` (`server/games-catalog.js`) tradueix `hitster-custom` a `hitster-hits` en carregar una partida, de manera que les ja desades continuen funcionant. No es poden crear partides amb el nom antic. `/settings/music` redirigeix a `/settings/hits`; `/api/hitster/music/*` ja no existeix.
- **SQLite (mode local):** migració automàtica en obrir la base (actualitza `gameType` a les partides i reanomena la taula).
- **Supabase:** desplegar primer el codi i aplicar tot seguit `supabase/migrations/202701010003_rename_custom_to_hits.sql` (idempotent). Entre els dos passos el catàleg de Hits falla, perquè el codi nou consulta la taula nova; fer-los seguits i sense partides de Hits en curs. Les taules `_legacy` no es toquen.
