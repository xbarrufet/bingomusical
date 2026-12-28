# Design

## Context

Vegeu `proposal.md` per a la motivació. L'estat actual rellevant:

- `games` té `game_type` i `game_config`; `games-catalog.js` defineix cada tipus (`usesPlayers`, `normalizeConfig`, `validate`). Descobriment ja funciona sense cartrons.
- La cançó que sona és l'última de `game.drawn` (taula `draws`, amb `song_snapshot`, `playlist_number` únic per partida). `playback` (rellotge, pausa, `offsetMs`) i `lyrics.js` treballen sobre aquesta cançó actual. `screenView` i `mountTvControls` la llegeixen.
- `drawSong` tria una cançó de la playlist, la fa sonar (`playSpotifySong`) i l'afegeix a `drawn`. La lletra es descarrega en paral·lel (`ensureLyrics`).
- La TV vinculada s'autentica amb `X-TV-Secret` i només pot executar una llista tancada d'accions (`TV_ACTIONS`). El token resol a `game.hostId`.
- L'estat és dual: Supabase si hi és, memòria si no (`repositories.js`). A Vercel cada petició pot ser una invocació diferent.
- Spotify només s'usa per a playlists i reproducció; no hi ha cerca.
- Només es mostra lletra segons `config.lyrics` (`off`, `after-reveal`, `always`).

## Goals / Non-Goals

**Goals:**
- Que Karaoke sigui un tipus de partida més, reutilitzant sala, jugadors, TV, finalització, lletra i rellotge, i que no obligui a tocar els jocs existents.
- Que «Reprodueix» deixi la partida en el mateix estat que un `draw`, de manera que la pantalla, la lletra i la sincronització no sàpiguen si és un joc o Karaoke.
- Garantir una petició per jugador i un màxim de 5 a la cua sota concurrència i que «Reprodueix» no consumeixi dues peticions.

**Non-Goals:**
- Auto-avançar la cua quan acaba la cançó (és manual, per decisió).
- Reordenar o prioritzar peticions.
- Que el Karaoke aparegui al wizard de nova partida.

## Decisions

### 1. Karaoke és un `game_type` amb entrada pròpia

Es registra `karaoke` a `games-catalog.js` amb `usesPlayers: true`, sense `playlistDisplay`, i `available: false` al catàleg públic del wizard perquè no se'n pugui triar. `createGame` en té un camí propi (`createKaraokeGame`) sense playlist ni cartrons: reutilitza el codi de sala, el grup i `hostId`. La partida neix en estat `playing`, perquè no té fase de lobby ni «Inicia». `game.maxSongs` és 0 i els endpoints de joc (`draw`, `reveal`, `mark`) responen 400 per a aquest tipus.

*Alternativa descartada*: entitat nova `karaoke_sessions`. Duplicaria sala, jugadors, finalització i `tv_sessions.game_id`.

### 2. «Reprodueix» és un `drawSong` amb la cançó de la cua

`playKaraoke(game, organizer)` pren la primera petició de la cua, crida `playSpotifySong` amb l'URI de la petició i fa exactament el que `drawSong` fa després: `playback = startPlayback(...)`, `drawn.push({ number, playlistNumber: number, title, artist, durationMs, image, spotifyUri, revealed: true, requestedBy })`, `paused = false`. `playlistNumber` és simplement la seqüència 1..n, així que la unicitat de `draws` es manté. Com que la cançó entra a `drawn` ja revelada:

- `?view=screen` ja la mostra, i `GET /lyrics` ja la serveix amb `lyrics: always`.
- `pause`, `resume`, `lyrics/offset` i `applyProgress` funcionen sense canvis.
- `mountTvControls` només ha d'afegir el botó «Reprodueix» i amagar Revela i Nova cançó.

Per a Karaoke, `lyricsMode()` retorna `always` sense llegir config, perquè no hi ha cap opció de lletra.

*Alternativa descartada*: una taula `karaoke_current` apart. Obligaria a duplicar el rellotge i la lletra.

### 3. La cua és una taula amb unicitat

Taula `karaoke_requests (id, game_id, participant_id null, requester_name, song_snapshot jsonb, position bigint, status 'pending'|'playing'|'cancelled'|'played', created_at)` amb:

- índex únic parcial `(game_id, participant_id) where status = 'pending' and participant_id is not null`: fa complir una petició per jugador sota concurrència. L'organitzador té `participant_id null` i no queda afectat.
- `position` creix per partida i dona l'ordre d'arribada.

«Reprodueix» pren la petició amb un `UPDATE … SET status='playing' WHERE id = (select … order by position limit 1 for update skip locked) AND status='pending' RETURNING *`: si dues ordres arriben alhora, només una la rep i l'altra respon «no hi ha cap petició». Si Spotify falla després, la petició torna a `pending` conservant la posició.

El límit total de 5 és una constant (`KARAOKE_MAX_QUEUE`). Es comprova i s'insereix en una sola sentència (`INSERT … SELECT … WHERE (select count(*) … status='pending') < 5`), perquè dues peticions simultànies no passin el límit. En mode simple es comprova a la mateixa funció síncrona.

La cançó actual no compta per al límit perquè passa a `playing`. En mode simple, la cua és un array a l'objecte de la partida (en memòria, un sol procés, sense carreres), amb les mateixes regles.

*Alternativa descartada*: la cua a `game_config` (jsonb). Llegir-modificar-escriure perd peticions i no pot garantir la unicitat per jugador sota concurrència a Vercel.

### 4. Cerca i comprovació de la lletra

- `GET /api/games/:id/karaoke/search?q=` crida `/v1/search?type=track&limit=10` amb el token de l'organitzador de la partida (`game.hostId`). L'autoritza el token de jugador (capçalera) o l'organitzador; el límit per jugador és d'unes poques peticions per minut i es controla en memòria amb finestra lliscant; en producció és best-effort per invocació. Retorna `{ id, uri, title, artist, durationMs, image }`.
- `POST /api/games/:id/karaoke/request` rep la cançó del candidat (id, URI, títol, artista, durada), la valida contra Spotify per l'id i no confia en el que digui el client. Després crida `ensureLyrics` amb prioritat alta (cua de `lrclib-client`, vegeu `lyrics-rate-limiting`). Si el resultat és `not_found` o falla, no s'afegeix. La lletra queda a la cache `song_lyrics`, de manera que «Reprodueix» no espera LRCLIB.
- Cap candidat de la llista dispara cap consulta de lletra.

Els dos endpoints fan servir la mateixa autenticació de jugador que `heartbeat` (hash del `joinToken`).

### 5. Lletra sense temps: scroll proporcional

`GET /lyrics` ja retorna `synced: false` i `plain`. `screenView` ja la mostra amb `is-plain`; es canvia perquè en Karaoke el contenidor faci scroll amb `progress = (elapsedMs + offsetMs) / durationMs`, amb el mateix rellotge local que el resaltat. La durada és `drawn.at(-1).durationMs`. Si falta, es mostra el text estàtic. Els botons de sync, que ara només tenen sentit amb lletra sincronitzada (`setLyricsSynced`), també s'activen en lletra plana de Karaoke. El valor d'offset és el mateix (`±0,5 s`).

### 6. Cua i nom a la pantalla

`publicGame(game, audience)` afegeix `karaoke: { queue: [{ id, name, title, artist, mine? }], current: { requestedBy } }` per al tipus `karaoke`. Per a `audience=player`, `mine` es calcula pel `participantId` del token i no es retorna cap altre identificador. `screenView` afegeix un panell «Properes» i, a «ara sona», el nom de qui l'ha demanat, en lloc del QR de la zona de lletra; el QR de sala es manté com a la resta de pantalles.

### 7. Permisos

- `karaoke/play` entra a `TV_ACTIONS` (i només si `game.gameType === 'karaoke'`).
- `karaoke/request` i `karaoke/cancel` accepten el token del jugador (cancel·la només la seva) o l'organitzador (qualsevol). Mai el token de TV.
- `karaoke/search` accepta organitzador o jugador.
- `close` segueix només per a l'organitzador.

### 8. UI

- Portada: botó «Karaoke» que crida `createKaraokeGame` i va al panell. No usa el wizard.
- Panell: nou `karaokeAdminView`, copia reduïda del control de partida: cerca, cua amb «Cancel·la», «Reprodueix», pausa/reprèn, sync, vincular TV, «Finalitzar la sessió».
- Jugador: `karaokePlayerView`, amb la mateixa cerca i la cua, en lloc de `playerView` quan `gameType === 'karaoke'`.
- Cerca: component compartit per a ambdós (camp, debounce, llista de candidats, estat «comprovant lletra»).

## Risks / Trade-offs

- [El límit de cerques per jugador en memòria no és global a Vercel] → Es considera best-effort; el límit real és el de Spotify. Una futura millora pot guardar-ho a la BD.
- [Spotify en mode desenvolupament pot limitar la cerca o necessitar Premium per reproduir] → Es reutilitza el mateix requisit que a les partides (Premium i dispositiu actiu); el missatge d'error de `playSpotifySong` es mostra a l'administració.
- [Una cançó no disponible al mercat de l'organitzador pot no sonar] → Es mostra l'error i la petició continua a la cua; l'organitzador la pot cancel·lar.
- [La lletra podria no ser de la mateixa versió que la de Spotify (durada diferent)] → Els botons de sync i el recurs de `durationMs` del candidat ho compensen; el scroll proporcional no depèn de la durada de LRCLIB.
- [Que «Reprodueix» talli la cançó que sona] → És la decisió presa; el botó pot canviar l'etiqueta a «Següent» quan ja hi ha una cançó sonant.
- [Una petició amb lletra comprovada que després no es pot reproduir] → La lletra és a la cache i la petició es manté a la cua.

## Migration Plan

1. Migració SQL nova `karaoke_requests` (append-only) amb RLS activada i cap política, perquè només hi accedeix el backend.
2. Desplegar backend i frontend junts; un tipus `karaoke` desconegut per un client antic només fa que no es pugui obrir.
3. Revertir: eliminar el botó de la portada és suficient per amagar la funció; la taula pot quedar sense ús.

