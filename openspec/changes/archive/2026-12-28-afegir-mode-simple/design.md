# Design

## Context

Veure `proposal.md` per al motiu i `specs/operating-modes/spec.md` per al comportament. Base de partida (després de `preparar-separacio-nucli`):

- Les diferències entre versions són quatre costures de servidor (`server/auth/organizer-auth.js`, `server/db/*`, `server/spotify-credentials.js` + `spotify-secrets.js`, i les rutes `routes/auth.js` i `routes/spotify-credentials.js`) i una de client (`public/admin-home.js` més el `<script>` de supabase-js a `index.html`).
- El codi compartit només usa: `authenticateOrganizer`/`requireOrganizer`, `repositories.js` i la interfície de `spotify-credentials.js` (`getCredentials`, `getRefreshToken`, `saveConnection`, `rotateRefreshToken`, `status`, `createOAuthState`, `consumeOAuthState`, `onConnectionDropped`).
- `repositories.js` ja cau a memòria (partides, grups i cache de lletres) quan Supabase no està configurat.
- `spotify.js` és agnòstic de l'emmagatzematge; tot el que no sigui l'API de Spotify passa per `spotify-credentials.js`.

## Goals / Non-Goals

**Goals:**
- Un sol repo amb dos modes triats per `BINGO_MODE`, sense `if (mode)` escampats pel codi compartit.
- Que el mode simple funcioni sense `@supabase/supabase-js` instal·lat i sense cap secret de Supabase.
- Que afegir funcionalitat al nucli arribi als dos modes sense feina addicional.

**Non-Goals:**
- Login o contrasenya al mode simple (`ADMIN_PASSWORD` opcional queda per a un altre change).
- Migrar dades entre modes.
- Persistir partides al mode simple.
- Canviar el comportament del mode supabase.

## Decisions

### 1. Selecció del mode en un sol lloc

`server/mode.js` resol `BINGO_MODE` (o el valor per defecte segons `SUPABASE_URL`) una vegada en carregar, valida el valor i exporta `mode`, `isSimple` i `isSupabase`. Un valor invàlid llança un error en carregar el mòdul i atura l'arrencada. Les costures el consulten; el codi compartit no.

**Alternativa descartada:** detectar el mode només per la presència de `SUPABASE_URL`. És implícit i fa que un `.env` amb Supabase deixat per error canviï silenciosament el comportament. S'ha mantingut només com a valor per defecte, amb `BINGO_MODE` com a decisió explícita.

### 2. Cada costura té un selector i una implementació per mode

Per no tocar els consumidors, els mòduls actuals es converteixen en selectors i les implementacions passen a fitxers germans:

| Selector (camí estable) | Mode supabase | Mode simple |
|---|---|---|
| `server/auth/organizer-auth.js` | `auth/supabase-auth.js` | `auth/simple-auth.js` |
| `server/spotify-credentials.js` | `spotify-credentials-supabase.js` | `spotify-credentials-simple.js` |
| `server/db/supabase.js` | client Supabase | exporta `supabase: null` i `supabaseConfigured: false` |
| `public/admin-home.js` (servit per mode) | `public/modes/supabase.js` | `public/modes/simple.js` |

Un selector és `module.exports = isSupabase ? require('./x-supabase') : require('./x-simple')`, de manera que **només es carrega el mòdul del mode actiu**; el mode simple mai fa `require` de `@supabase/supabase-js`.

### 3. Organitzador únic

`simple-auth.js` retorna sempre `{ id: 'organizer' }` des de `authenticateOrganizer`; `requireOrganizer` el retorna sense respondre 401, i la comprovació de propietat (`game.hostId === id`) passa perquè totes les partides pertanyen al mateix identificador. `listOpenGames` filtra per aquest id i funciona sense canvis. L'objecte conserva el camp de bypass de tests perquè els tests existents segueixin valent.

### 4. Credencials de Spotify del mode simple

`spotify-credentials-simple.js` implementa la mateixa interfície:
- `getCredentials` retorna `{ clientId, clientSecret }` de l'entorn o `null` si falta alguna.
- `status` calcula `configured` i `authenticated` (fitxer de token o `SPOTIFY_REFRESH_TOKEN` presents) i inclou la Redirect URI.
- `getRefreshToken` llegeix el fitxer o l'entorn; si no hi és, llança «Connecta primer el compte de Spotify».
- `saveConnection` i `rotateRefreshToken` escriuen el fitxer: `SPOTIFY_TOKEN_FILE` o `data/spotify-token.json` per defecte, creant el directori, escrivint a un fitxer temporal i renomenant, amb permisos `0600`. `data/` s'afegeix a `.gitignore`.
- `createOAuthState`/`consumeOAuthState` usen un `Map` en memòria amb caducitat de 10 minuts i un sol ús (s'esborra en consumir-lo).
- `saveCredentials` i `deleteCredentials` no s'exposen (les rutes no es registren) i, si es criden, llancen.

El token es guarda en text pla perquè no hi ha cap secret de xifratge al mode simple; la protecció és el permís del fitxer i que `data/` quedi fora del repo. Es documenta al README. **Alternativa descartada:** xifrar-lo amb una clau d'entorn; afegiria una variable obligatòria i complexitat per a un servidor d'un sol usuari, i el Client Secret ja és a l'entorn en text pla.

### 5. Rutes condicionals

`server/api.js` registra `routes/auth.js` i `routes/spotify-credentials.js` només en mode supabase; en mode simple aquestes rutes cauen al 404 existent. S'hi afegeix `GET /api/mode`. `GET /api/auth/me` no s'usa al mode simple.

### 6. Frontend per mode, servit pel servidor

El servidor serveix `/admin-home.js` des del fitxer del mode actiu (`public/modes/<mode>.js`), de manera que `index.html`, els service workers i `app.js` no canvien i no cal cap petició addicional ni parpelleig. Cada fitxer exposa les mateixes globals (`home`, `ensureAdminReady`, `adminAuthToken`, `restoreOAuthSession`). El `<script>` de supabase-js desapareix d'`index.html` i es carrega de forma mandrosa (amb el `loadScript` existent) dins `modes/supabase.js`, de manera que el mode simple no el descarrega mai.

`modes/simple.js` implementa: `ensureAdminReady` = Spotify connectat; `adminAuthToken` = `null`; `restoreOAuthSession` = no-op; `home()` mostra la presentació, l'estat de Spotify (variables que falten, «Connecta Spotify» o «Nova Partida»), la llista de partides obertes i el botó de reconnexió. Reutilitza les classes CSS existents.

### 7. Persistència

`db/supabase.js` no crea el client en mode simple, així que `supabaseConfigured` és fals i `repositories.js` (partides, grups, cache de lletres) usa els `Map` existents sense cap canvi. La cache de lletres no té límit ni neteja: amb com a màxim `BINGO_MAX_PLAYLIST_SONGS` cançons són uns centenars de KB.

### 8. Dependència opcional i desplegament

`@supabase/supabase-js` passa a `optionalDependencies`; el `Dockerfile` instal·la amb `npm ci --omit=optional`. El `Dockerfile` usa una imatge Node LTS, un usuari no root, `data/` com a volum i `HEALTHCHECK` sobre `/api/health`. Vercel (`api/` i `vercel.json`) es manté per al mode supabase.

## Risks / Trade-offs

- [Dos camins de codi al mateix repo] → Córrer els tests existents en mode simple (via variable d'entorn) i afegir un test propi del mode simple; el CI/script `test:all` executa els dos modes.
- [El mode simple sense login queda exposat] → README i `.env.example` ho adverteixen; recomanació de xarxa local, VPN o proxy amb contrasenya.
- [Refresh token en text pla al disc] → Permís `0600`, directori fora de l'arbre servit i fora de git; alternativa `SPOTIFY_REFRESH_TOKEN` per a entorns que prefereixin secrets del seu orquestrador.
- [Un `.env` amb Supabase canvia el mode per defecte] → `BINGO_MODE` explícit a `.env.example` per a cada mode.
- [Tests de mode supabase que mocken `db/supabase`] → S'executen amb `BINGO_MODE=supabase` explícit perquè els mocks vagin pel camí esperat.
- [Reinici esborra les partides en curs] → Acceptat per disseny i documentat; l'organitzador veu el missatge «Partida no trobada» si els jugadors reconnecten.

## Migration Plan

1. Implementar els selectors i les implementacions simples sense canviar el comportament del mode supabase (tests en verd en aquest mode a cada pas).
2. Afegir el mode simple i els seus tests.
3. Documentació i fitxers de desplegament.

No hi ha migració de dades. Reversió: `git revert`; el mode per defecte continua sent `supabase` quan hi ha `SUPABASE_URL`, així que els desplegaments existents no canvien.

## Open Questions

- Si el fitxer de token per defecte ha de ser `data/spotify-token.json` o a l'arrel; es fixa en implementar i no afecta els specs.
