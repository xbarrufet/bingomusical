# Proposal

## Why

El mode simple (un organitzador, local o Docker) guarda tot en memòria: un reinici o una actualització del contenidor perd les partides en curs, la cache de lletres (amb el límit de LRCLIB) i les vinculacions de TV. A més, la persistència en memòria i la de Supabase conviuen barrejades a `repositories.js`, `tv-sessions.js` i `karaoke-queue.js` amb comprovacions `if (!supabaseConfigured)` a cada funció, a diferència de l'autenticació i les credencials de Spotify, que ja tenen una implementació per mode. Passar el mode simple a SQLite li dona una persistència real sense servidor de base de dades, i separa clarament els dos camins (base per al futur `temps-real-supabase`).

## What Changes

- El mode simple desa partides (jugadors, cartrons, extraccions, reproducció i cua de Karaoke), cache de lletres i sessions de TV en un fitxer **SQLite** (`node:sqlite` integrat a Node 22, sense dependència nativa nova). Una partida en curs sobreviu a un reinici.
- Fitxer configurable amb `BINGO_SQLITE_PATH` (per defecte `data/bingo.sqlite`; `:memory:` quan `NODE_ENV=test`); al Docker, `/data/bingo.sqlite` dins del volum existent.
- Separar la capa de dades en dues implementacions amb una façana que tria segons el mode, igual que `auth/organizer-auth.js` i `spotify/credentials.js`: `*-supabase.js` (només Supabase) i `*-local.js` (Maps en memòria amb persistència a SQLite en mode simple). Desapareixen les branques `supabaseConfigured` dels tres fitxers; les exportacions no canvien.
- En mode supabase no es carrega SQLite. En mode supabase sense Supabase configurat (tests, desenvolupament) continua l'estat només en memòria, sense fitxer.
- En arrencar es purguen les partides acabades i les inactives des de fa més de 7 dies, perquè no hi hagi historial (es manté el comportament actual de no conservar partides acabades).
- **BREAKING (comportament)**: els requisits «només en memòria» del mode simple deixen de ser certs. Vercel continua només amb Supabase; el mode simple no és un objectiu a Vercel (no té disc persistent).
- Docs (`docs/tecnic.md`, `README.md`), `Dockerfile` i scripts de test (`BINGO_SQLITE_PATH=:memory:`).
- Sense canvis d'API, de rutes ni de frontend.

## Capabilities

### New Capabilities

### Modified Capabilities
- `operating-modes`: el requisit «Partides i lletres només en memòria en mode simple» passa a persistència a SQLite entre reinicis.
- `game-lifecycle`: «Persistència de l'estat» indica SQLite per al mode simple i memòria només si no hi ha emmagatzematge.

## Impact

- `server/db/{repositories,tv-sessions,karaoke-queue}.js` (es converteixen en façanes), nous `server/db/sqlite.js`, `repositories-local.js`, `repositories-supabase.js` i equivalents per a TV i Karaoke; `server/state.js`, `server/mode.js` (ruta del fitxer).
- `Dockerfile` (`BINGO_SQLITE_PATH`), `package.json` (`engines`, scripts `test:simple`), `.gitignore` (ja ignora `data/`).
- Tests: nous per a SQLite i reinici; els existents han de seguir verds en els dos modes. `persistence-test` (Supabase real) no es veu afectat.
- Requisit: Node ≥ 22.13 (en 22.5–22.12 `node:sqlite` exigeix un flag). El Dockerfile (`node:22-alpine`) i el CI (`22`) ja ho compleixen.
