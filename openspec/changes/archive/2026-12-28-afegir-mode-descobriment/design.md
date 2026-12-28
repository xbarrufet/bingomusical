# Design

## Context

El bingo es modela com una partida amb `gameType` (`server/games-catalog.js`), estat `lobby → playing → finished`, jugadors i cartrons (`createCard`). `drawSong`, `revealSong`, pausa, lletres i `closeGame` no depenen dels jugadors. El Hitster hi consta com a no disponible.

## Goals / Non-Goals

**Goals:** reutilitzar tota la mecànica de reproducció; que el nou tipus no requereixi jugadors ni cartrons; canvis mínims al bingo.
**Non-Goals:** mecànica de Hitster, puntuació, historial persistent, canvis al model de dades de Supabase.

## Decisions

### 1. Un nou `gameType`, no un mode global
`discovery` s'afegeix a `games` del catàleg amb `normalizeConfig` que només conserva `lyrics` i un `validate` que només comprova `lyrics`; sense `validateSetup`. Així conviu amb el bingo a la mateixa instància, i `configForGame` ja resol per tipus. Alternativa descartada: una variable d'entorn (com `BINGO_MODE`), perquè l'elecció és per partida, no per instal·lació.

### 2. Creació directa en `playing`
`createGame` per a `discovery` omet `players`/`cardFields`, posa `status: 'playing'` i `players: []`. Si la playlist és de Spotify i encara no té cançons, `createGame` les carrega en aquest moment (a `startGame` es fa avui) perquè `drawSong` necessita `playlist.songs`. `startGame` no s'executa per a aquest tipus.

### 3. L'identificador intern es manté
La partida segueix tenint un `id` de 6 hex per a les URL de control (`?admin=`) i TV (`?screen=`), i per a la recuperació de partides obertes. «Sense sala» vol dir que no hi ha accés de jugadors (només la llista pública), no que no tingui identificador.

### 4. Rebuig als endpoints de jugador (join/heartbeat/mark)
`joinGame`, `heartbeat` i `markCell` retornen 400 si `game.gameType === 'discovery'`. Una sola guarda helper `assertAcceptsPlayers(game)`.

### 5. Opció general `playlistDisplay`
Es guarda a la partida, fora de `config` (que és per tipus de joc), com a `game.playlistDisplay = { show, onlyDiscovered }`, per reutilitzar-la en altres jocs. Un helper `normalizePlaylistDisplay(input, gameDefinition)` aplica els defaults del tipus (`discovery`: `show: true`), valida booleans i força `onlyDiscovered = false` si `show` és fals. El catàleg exposa els defaults per tipus perquè el wizard precarregui les caselles. Es desa amb la partida (a Supabase dins del JSON existent, sense canvis d'esquema; si no hi cap, es documenta a l'implementar).

### 6. Endpoint públic de la playlist
La vista `screen` no serveix (només exposa les revelades). S'afegeix `GET /api/games/:id/songs`, sense autenticació com la vista de TV, que per a `discovery` amb `show` cert retorna `{ status, songs: [{ number, title, artist }] }` ordenat per número, i res més. Si `onlyDiscovered` és cert, filtra les cançons revelades (les de `game.drawn` amb `revealed`) i les ordena per número. Per a altres tipus o amb `show` fals respon 404 perquè no exposi la playlist d'un bingo en curs.

### 7. Client
- Pas de playlist del wizard: dues caselles, «Mostrar playlist» i «Mostrar només cançons ja descobertes», aquesta deshabilitada (i desmarcada) mentre la primera no estigui marcada; s'envien com a `playlistDisplay` a `POST /api/games`.
- Wizard: si el joc triat és `discovery`, els passos són «Joc», «Llista de Spotify» i, en crear, redirigeix a `?admin=<id>`.
- `hostView`: amaga codi de sala, llista de jugadors i propietaris de la cançó (`owners`).
- `screenView`: variant sense llista de jugadors; cançó actual + historial dels revelats. Usa la vista `screen` existent, que ja només exposa les revelades.
- `/player?room=<id>` per a `discovery`: pàgina de només lectura amb la playlist completa `número - títol - intèrpret` ordenada per `playlistNumber`; sense formulari ni login. Es carrega un sol cop (la playlist no canvia durant la partida) i el refresc només serveix per detectar `finished`.
- `screenView`: mostra el QR (`/player?room=`) només si `show` és cert, sense la llista de jugadors.

## Risks / Trade-offs

- [El tipus es filtra per molts llocs del client] → centralitzar en una funció `usesPlayers(game)` i cobrir amb tests de vista.
- [La llista pública desvela tota la playlist per disseny] → no inclou l'ordre d'extracció ni la cançó actual i l'accés es limita al tipus `discovery`.
- [Partides recuperables sense cap jugador] → la llista de partides obertes ja filtra per amfitrió, no per jugadors; es verifica en tests.
- [Supabase: `players` buit i `cardFields` buit] → es desa `cardFields` per defecte per no canviar l'esquema.

## Migration Plan

Additiu: les partides de bingo existents no canvien. Reversió amb `git revert`.

## Open Questions

- Decidit: per defecte la llista és la playlist sencera, com a pistes; l'organitzador pot limitar-la a les descobertes o ocultar-la.
- Assumit: `show` és cert per defecte a Descobriment i fals a la resta de jocs quan s'hi afegeixi.
- Si la TV ha de mostrar el nombre de cançons restants (assumit: sí, «N de M»).
