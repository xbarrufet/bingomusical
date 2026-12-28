# Design

## Context

Veure `proposal.md` per al motiu. Estat actual rellevant:

- `routes/games.js` (~240 línies) barreja HTTP, regles de joc, autenticació (`requireOrganizer`) i persistència (`saveGame`).
- `spotify.js` barreja la crida a l'API de Spotify amb accés directe a Supabase (credencials, refresh token, connexions) i signatura de l'*state* OAuth.
- `lyrics.js` consulta Supabase directament per a la cache de lletres.
- `repositories.js` ja és la costura de partides, però exporta `supabase` i `supabaseConfigured` i les rutes en depenen.
- `public/app.js` (~530 línies) té al principi el login, les credencials de Spotify i la home; la resta (wizard, admin, TV, jugador) no depèn de l'autenticació excepte una comprovació al wizard.

Les tasques d'aquest change no han de tocar el comportament observable ni l'API HTTP.

## Goals / Non-Goals

**Goals:**
- Que la diferència entre el repo privat i el públic quedi limitada a un conjunt petit i enumerat de fitxers («fitxers substituïbles»).
- Que afegir un joc sigui un mòdul nou més una línia al registre, sense tocar rutes ni les parts substituïbles.

**Non-Goals:**
- Eliminar Supabase, crear la versió simple o el repo públic.
- Reescriure els algoritmes (cartró, lletres, playback) o l'UI.
- Introduir un framework d'injecció de dependències o un bundler.

## Decisions

### 1. Fitxers substituïbles (llista tancada)

Només aquests fitxers són específics d'una versió. La versió pública els substituirà íntegrament; la resta ha de ser idèntica entre repos.

| Costura | Fitxer(s) | Versió privada | Versió pública (futura) |
|---|---|---|---|
| Auth | `server/auth/organizer-auth.js`, `server/routes/auth.js` | Supabase | organitzador únic constant |
| Persistència | `server/db/supabase.js`, `server/db/repositories.js` | Supabase + memòria | només memòria |
| Credencials Spotify | `server/spotify-credentials.js`, `server/spotify-secrets.js`, `server/routes/spotify-credentials.js` | taules xifrades | env + fitxer de token |
| Estat OAuth | dins `spotify-credentials.js` | signat amb HMAC | mapa en memòria |
| UI d'accés | `public/admin-home.js` | login + credencials | botó «Connecta Spotify» |

**Alternativa descartada:** un sol fitxer `adapters.js` amb tot. Es descarta perquè una sola unitat gran provocaria conflictes en qualsevol canvi; amb fitxers separats el públic els pot esborrar o reescriure un a un.

### 2. Interfícies, no abstraccions genèriques

Cada costura és un mòdul CommonJS amb un conjunt petit de funcions, sense classes ni registres:

- Auth: `authenticateOrganizer(req) -> {id} | null`, `requireOrganizer(req, res, game?)` (retorna l'organitzador o respon 401/403).
- Persistència: `findGame`, `saveGame`, `savePlayback`, `listOpenGames`, `touchParticipant`, `tokenHash`, i **noves** `readLyricsCache(keys)` / `writeLyricsCache(key, record)`.
- Credencials Spotify: `getCredentials(ownerId)`, `getRefreshToken(ownerId)`, `saveRefreshToken(ownerId, token, meta)`, `status(ownerId)`, `createOAuthState(ownerId, returnTo)`, `consumeOAuthState(value)`. Les operacions d'edició de credencials (`save`, `delete`) només existeixen al privat.

`ownerId` és un identificador opac. El codi compartit no assumeix res sobre el seu format.

### 3. `spotify.js` es queda amb l'API; l'emmagatzematge surt

`spotify.js` manté: peticions de token, `spotifyRequest`, càrrega i sincronització de playlists, reproducció, cerca de dispositiu i callback. Tot accés a Supabase, a `encrypt`/`decrypt` i a `signState` passa a `spotify-credentials.js`. La signatura pública de `spotify.js` no canvia.

### 4. Regles de joc a un servei

`routes/games.js` es redueix a: analitzar la petició, cridar `requireOrganizer` quan cal, delegar a `services/game-service.js` i enviar la resposta. El servei exposa `createGame`, `startGame`, `changePlaylist`, `joinGame`, `markCell`, `heartbeat`, `drawSong`, `pause`, `resume`, `reveal`, `close`, `setLyricsOffset`, `prefetchLyrics`. Els errors de domini es llancen com `GameError { status, body }` i les rutes els tradueixen.

`services/game-service.js` és avui un simple `module.exports = require('../game')`. Es manté `game.js` (cartrons, `publicGame`) i es renomena el servei a la capa nova per no trencar importacions.

**Alternativa descartada:** deixar les regles a les rutes i només moure auth. No resol l'objectiu de poder afegir jocs sense conflictes a un fitxer que el privat també modifica.

### 5. Registre de jocs

`games-catalog.js` ja defineix `getGame`, `normalizeConfig`, `validate` i `available`. S'hi afegeix un ganxo opcional `validateSetup(config, { songCount })` perquè la comprovació específica de bingo (`cardPattern`) surti de la ruta. Un joc nou és `server/games/<nom>.js` més una entrada al registre.

### 6. Frontend per scripts, sense bundler

`public/app.js` s'ha de carregar com a script clàssic. Es treu a `public/admin-home.js` tot el que és auth, credencials i la funció `home()`. Aquest fitxer exposa `home()` i `ensureAdminReady()` (que el wizard usa en lloc de `/api/auth/me`). `index.html` carrega primer `admin-home.js` i després `app.js`.

## Risks / Trade-offs

- [Regressió silenciosa en moure codi] → Executar tots els `scripts/*-test.js` abans de començar (línia base) i després de cada pas; no es canvia cap contracte HTTP.
- [Tests que mocken `server/db/supabase`] → Ajustar només els punts de mock; el comportament provat és el mateix.
- [Les costures s'erosionen amb el temps] → Documentar la llista tancada de fitxers substituïbles a `docs/tecnic.md` i revisar-la en cada merge d'`upstream`.
- [El servei de joc retorna errors de forma diferent] → Cobrir els codis d'error existents (409, 401 `participant_auth_required`, 400) amb els tests de la partida finalitzada i d'entrada tardana.
- [`app.js` com a script clàssic amb globals] → Limitar els globals a `home` i `ensureAdminReady` i documentar-ho.

## Migration Plan

Pas a pas, amb els tests passant a cada pas i un commit per pas. No hi ha migració de dades ni desplegament especial. Reversió: `git revert` dels commits del change.

## Open Questions

- Si `lyrics.js` ha de deixar de rebre `supabase` o si només passa a cridar les noves funcions del repositori. Es resol en implementar, sense afectar l'enfocament.
