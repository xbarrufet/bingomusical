# Design

## Context

Observat al codi: `server/state.js` crea `Map`s globals (`games`, `groups`, `importedPlaylists`, `tvSessions`, catàlegs Hitster). `server/db/repositories.js` (377 línies), `tv-sessions.js` i `karaoke-queue.js` tenen, a cada funció, una branca `if (!supabaseConfigured)` amb la versió en memòria i una altra amb Supabase. `supabaseConfigured` és fals en mode simple i també en mode supabase sense credencials (és el cas de `npm run test:supabase-mode`, que blanqueja `SUPABASE_*`). Els serveis **muten els objectes de partida en lloc** (el `Map` retorna sempre la mateixa referència) i després criden `saveGame`; diversos tests accedeixen a `games` directament (`games.get(id).status = …`, `karaokeQueue`, etc.). La cua de Karaoke viu a `game.karaokeQueue` en mode local. `auth/organizer-auth.js` i `spotify/credentials.js` ja escullen implementació amb `isSimple` en un sol punt. `hydrateGame`, `tokenHash`, `lyricsMemoryCache`, `games`, `groups` i `importedPlaylists` s'exporten i s'usen fora. `node:sqlite` existeix a Node ≥ 22.5; sense flag des de la 22.13 (emet un `ExperimentalWarning`). Dockerfile: `node:22-alpine`; CI: `NODE_VERSION: 22`.

## Goals / Non-Goals

**Goals:**
- Persistència real al mode simple (partides, cache de lletres, sessions de TV) sense dependències noves ni servidor.
- Una implementació per mode amb una façana, sense branques `supabaseConfigured`.
- Cap canvi d'API, de rutes, de frontend ni de semàntica observable.

**Non-Goals:**
- Persistir els catàlegs Hitster personalitzats, `importedPlaylists`, els grups (llegat) ni la cache de MusicBrainz (continuen en memòria; es poden afegir amb el mateix mecanisme).
- Fer funcionar el mode simple a Vercel (no té disc persistent).
- Migrar dades entre Supabase i SQLite.
- Normalitzar l'esquema SQLite (jugadors, cartrons… en taules pròpies).

## Decisions

- **`node:sqlite` (`DatabaseSync`) en lloc de `better-sqlite3`.** És integrat, sense binari natiu: no cal compilar a `alpine`, `npm ci --omit=optional` no canvia i Vercel no hi té res a empaquetar. Es carrega només des del mode simple (`require` mandrós), de manera que en mode supabase no es carrega i Vercel no el veu. No s'afegeix `engines` a `package.json` (Vercel l'usa per triar la versió de Node i el mode supabase no necessita 22.13): `sqlite.js` falla amb un missatge clar si `node:sqlite` no hi és. L'`ExperimentalWarning` es manté (és informatiu; amagar-lo amagaria també altres avisos).
- **Les partides segueixen sent objectes vius en un `Map`; SQLite és el magatzem durador (write-through + càrrega a l'arrencada).** Alternativa descartada: llegir i escriure cada partida de SQLite a cada crida. Els serveis i els tests depenen de mutar la mateixa referència i de `games.get(id)`; hidratar un objecte nou a cada `findGame` canviaria la semàntica (mutacions sense `saveGame` es perdrien, i `games` deixaria de ser la font). Amb el `Map` com a cache, `findGame` i la resta de lectures no canvien; `saveGame` escriu a SQLite i l'arrencada carrega les partides. És apropiat per a un procés únic (el mode simple és un únic organitzador i procés).
- **Emmagatzematge com a JSON per fila.** Taules `games(id PK, host_id, status, data TEXT, updated_at)`, `lyrics_cache(key PK, data TEXT, fetched_at)` i `tv_sessions(id PK, pair_code, game_id, expires_at, data TEXT)`. L'esquema es versiona amb `PRAGMA user_version` (migracions numerades a `server/db/sqlite.js`). Es fa servir `journal_mode=WAL` i `synchronous=NORMAL`. Les escriptures són síncrones; el volum és petit (una partida és ~20–60 KB de JSON).
- **Separació d'implementacions amb façana, segons el patró existent.** `repositories.js`, `tv-sessions.js` i `karaoke-queue.js` passen a ser façanes que escullen `*-supabase.js` si `supabaseConfigured`, i `*-local.js` en cas contrari. `*-local.js` són els `Map`s actuals més, **només si `isSimple`**, la persistència SQLite. Així es conserva el cas «mode supabase sense Supabase configurat» (tests, desenvolupament) en memòria pura i sense SQLite. Les exportacions (`games`, `groups`, `importedPlaylists`, `lyricsMemoryCache`, `hydrateGame`, `tokenHash`, etc.) no canvien; un test fixa la superfície pública, com a `game-service-exports-test`.
- **Persistència explícita als punts on ja es desa.** `saveGame` (que ja crida cada servei després de mutar) escriu la fila; `writeLyricsCache` escriu la cache; a les sessions de TV s'afegeix l'escriptura a `create`, `pair` i `delete`, perquè `pairTvSession` muta l'objecte sense tornar-lo a desar. La cua de Karaoke viu dins de `game` i es persisteix amb la partida (cal comprovar que cada mutació de cua és seguida d'un `saveGame`).
- **Purga en arrencar.** S'esborren les partides `finished` i les no modificades en 7 dies, i les sessions de TV caducades, i després es carrega la resta al `Map`. Manté l'absència d'historial del requisit actual sense afegir cap tasca de fons.
- **Camí del fitxer.** `BINGO_SQLITE_PATH`; per defecte `data/bingo.sqlite` (`data/` ja és a `.gitignore`); `:memory:` si `NODE_ENV=test`. Es crea el directori si falta. Al `Dockerfile` s'afegeix `BINGO_SQLITE_PATH=/data/bingo.sqlite` (el volum `/data` ja existeix).
- **Tests.** Els scripts `test:simple` fixen `BINGO_SQLITE_PATH=:memory:` perquè els fitxers de test s'executen en paral·lel, un procés per fitxer. Un test nou arrenca el servidor amb un fitxer temporal, crea una partida (inclosa Karaoke i una sessió de TV vinculada), l'atura i el torna a arrencar per comprovar que tot hi és; un altre cobreix la purga i la migració d'esquema.

## Risks / Trade-offs

- **Mutacions sense `saveGame`**: només es perdrien en reiniciar (en memòria no es perdien fins al reinici). Mitigació: tests de reinici per a Bingo, Hitster, Karaoke i TV, i revisar les crides a `saveGame` dels serveis; els camps efímers (`connected`, `lastSeenAt`) es recalculen.
- **Escriptura síncrona al camí calent** (`saveGame` a cada interacció): `DatabaseSync` en WAL fa escriptures de microsegons a milisegons; el mode simple té una sala i pocs jugadors. Si calgués, es podria agrupar amb un *debounce* per partida.
- **`node:sqlite` és experimental**: l'API pot canviar en versions futures de Node. Aïllar-la a `server/db/sqlite.js` limita el canvi d'un eventual reemplaçament per `better-sqlite3` a un sol fitxer.
- **Dades antigues no migrades**: en mode simple actual no hi ha res persistit, així que no cal migració.
- **Fitxer a un volum**: sense volum, el contenidor perd les dades com abans; es documenta.
