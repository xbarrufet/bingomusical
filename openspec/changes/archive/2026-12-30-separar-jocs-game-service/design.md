# Design

## Context

Estat actual verificat (motivació a proposal.md):

- `game-service.js` (986 línies, ja formatat amb Prettier) té 35 exports: `...core` (de `server/game.js`), `GameError`, el cicle de vida, les accions de Hitster, `touchParticipant` i tres helpers de Hitster que només usen els tests.
- Importadors: `routes/games.js` (tot com a `service`), `api.js` (`localIp`, que ve de `core`), `karaoke-service.js` (`GameError`) i tres tests (`hitster-bso-domain`, `hitster-music`, `hitster-round-completion`).
- Hi ha ramificació per tipus dins de funcions compartides: `createGame` (despatx per `gameType`), `startGame` (branca Hitster, branca cartró), `markCell` (Hitster o cartró), `joinGame` (cartró si no és Karaoke) i `prepareHitsterRound` (BSO, musical, Custom).
- Estat de mòdul: `lastPlaybackSync` (Map) i `hitsterPrepareLocks` (Set). Són mòduls únics, així que han de continuar vivint en un sol lloc cadascun.
- `karaoke-service.js` ja existeix i `createGame` el carrega de manera mandrosa (`require('./karaoke-service')`).
- La lògica pura de Hitster (`hitsterQuestion`, `hitsterMusicQuestion`, `hitsterExpected`, `hitsterAnswerCorrect`, `hitsterRoundSolution`...) no depèn de res extern i ja té tests.

## Goals / Non-Goals

**Goals:**
- Cap mòdul de joc depèn de la façana; el graf de dependències és acíclic.
- `game-service.js` queda per sota de ~400 línies, només amb allò compartit.
- La superfície d'exportació de `game-service.js` és idèntica abans i després.
- Cada pas queda verd a `npm test` i es pot revertir sol.

**Non-Goals:**
- Canviar noms de funcions exportades, firmes, missatges d'error o codis HTTP.
- Convertir els jocs en un sistema de plugins o classes (patró estratègia). Es fa un despatx explícit per `gameType`, que és el que ja hi ha.
- Reescriure la lògica interna dels jocs (p. ex. simplificar `joinGame` o `startGame`).
- Tocar `server/game.js`, `games-catalog.js` o les rutes.

## Decisions

1. **`errors.js` primer.** `GameError` i `fail` van a `server/services/errors.js`; `game-service.js` els reexporta. Això trenca el cicle `karaoke-service` ↔ `game-service` i és el que fa possible que els mòduls de joc importin errors sense dependre de la façana. Alternativa: deixar `GameError` a la façana i passar-lo per paràmetre; descartada per lletja.
2. **Un mòdul de suport, no tres.** `game-support.js` agrupa el que comparteixen almenys dos jocs: `noteFallback`, `assertNotKaraoke`, `assertAcceptsPlayers`, els helpers de playlist (`normalizePlaylistNumbers`, `spotifyPlaylistStub`, `capPlaylist`, `assertPlaylistSize`, `playlistCount`, `effectiveCount`, `isSpotifyId`), `isHitster*` i `syncPlayback` amb el seu `Map`. Alternativa: un fitxer per tema; descartada perquè cadascun tindria 20–40 línies.
3. **Hitster en tres fitxers segons dependències.** `questions.js` és pur (sense `require` de Spotify ni de repositoris), així que es pot provar sol; `rounds.js` és l'únic que toca MusicBrainz, el catàleg i Spotify i és on viu `hitsterPrepareLocks`; `game.js` agrupa creació, inici, marcatge i resum de colors, que són curts. Alternativa: un sol `hitster-service.js` de ~450 línies; descartada perquè repetiria el problema.
4. **Bingo i Descobriment com a serveis propis**, al costat de `karaoke-service.js`, amb els noms `bingo-service.js` i `discovery-service.js`. `createGame` queda a la façana com a despatxador: valida el tipus i delega. La part comuna de la validació de playlist de Bingo/Descobriment (cerca, mida, normalització, `playlistDisplay`) es queda a la façana perquè les dues branques l'usen abans de delegar.
5. **Branques per tipus a funcions compartides.** `startGame` i `markCell` mantenen a la façana el despatx de dues línies (`isHitster ? hitster.start : bingo.start`), i el cos de cada branca va al seu mòdul. `joinGame` es queda sencer a la façana: la seva única dependència del joc és la creació del cartró (`createCard`, de `server/game.js`), que ja és comuna.
6. **Façana amb reexports idèntics.** Es fa servir un `module.exports` explícit, amb els 35 noms d'avui, i un test (`game-service-exports-test.js`) que n'afirma la llista ordenada. Així, perdre un export per error falla al CI. Alternativa: dependre només que els tests existents fallin; descartada perquè no cobreixen les rutes d'error.
7. **Ordre per grups petits.** (a) errors + suport, (b) Hitster pur, (c) rondes de Hitster, (d) creació/inici/marcatge de Hitster, (e) Bingo i Descobriment, (f) neteja de la façana. Cada grup mou codi sense canviar-lo i acaba amb `npm test` verd. Alternativa: tot en un sol pas; descartada pel risc.
8. **Moviments mecànics.** El codi es mou tal qual (amb `git mv` quan és un fitxer sencer i còpia de blocs en cas contrari), sense reformular. Els canvis es limiten a imports/exports. El format es manté amb Prettier (`npm run format`).

## Risks / Trade-offs

- [Un `require` circular nou apareix en moure funcions] → Graf definit a la decisió 1–4 (`errors` ← `game-support` ← mòduls de joc ← façana); es comprova amb `node -e "require(...)"` de cada mòdul i amb els tests.
- [Estat de mòdul duplicat si un `Map` o `Set` acaba a dos fitxers] → Cada un té un únic propietari (`game-support` per a `lastPlaybackSync`, `hitster/rounds` per a `hitsterPrepareLocks`).
- [Tests que substitueixen funcions d'altres mòduls (`spotify.xxx = ...`) i depenen de l'ordre de `require`] → Els mòduls nous es carreguen dins la mateixa cadena de `require` que `game-service.js`; es verifica amb `karaoke`, `device`, `hitster-*` i `spotify-playback`.
- [Pèrdua de cobertura per no haver-hi tests de la lògica de `startGame`/`joinGame`] → No es reescriu aquesta lògica; es mou. `smoke`, `late-join`, `discovery`, `finished-game` i els tests de Hitster la recorren.
- [Un moviment gran no es pot revisar bé al diff] → Un commit per grup, i `git diff --color-moved` per revisar que només ha canviat la ubicació.
- [Vercel] → La traça estàtica segueix els `require` literals; `createGame` ja usa un `require` literal mandrós per a Karaoke, i no se'n afegeixen de dinàmics.
