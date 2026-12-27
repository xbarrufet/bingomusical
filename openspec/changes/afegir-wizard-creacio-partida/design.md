# Design

## Context

Estat actual (vegeu proposal.md per la motivació):

- `home()` a [public/app.js](public/app.js) crea la sala en prémer "Nova Partida" amb `playlists[0]` i redirigeix a `?setup=ID`; `setupView` és la pantalla de preparació amb el selector de playlist, el codi de sala, els jugadors i el botó d'inici.
- La graella surt de `bingoNumColumns()` / `bingoNumRows()` (variables d'entorn) i `numbersPerRow = 5` està fix a `createCard` ([server/game.js](server/game.js)). `hydrateGame` ([server/db/repositories.js](server/db/repositories.js)) reconstrueix `rows`/`columns` del cartró des de les mateixes funcions d'entorn, de manera que canviar la configuració per partida trencaria els cartrons desats.
- La taula `games` de Supabase no té camps per al tipus de joc ni per a la configuració; `saveGame` fa `upsert` de columnes explícites.
- Les cançons d'una playlist de Spotify no es carreguen fins a `start`; en crear la sala només es coneix `songCount`.
- "Caselles amb número per fila" (`numbersPerRow`) s'interpreta com les caselles amb cançó de cada fila; la resta queda buida, com al bingo de 90 boles.

## Goals / Non-Goals

**Goals:**
- Un únic punt d'extensió per jocs (registre de jocs amb disponibilitat, valors per defecte i validació) perquè afegir el Hitster no obligui a reescriure el wizard ni l'API.
- Configuració per partida persistida i immutable un cop creada la sala.
- Validar la configuració al client (feedback immediat) i al servidor (font de la veritat).

**Non-Goals:**
- Implementar la mecànica del Hitster (només es mostra com a "Aviat").
- Modificar la configuració d'una sala ja creada.
- Canviar la numeració per rangs de columna ni el flux de joc/extracció.

## Decisions

**1. Registre de jocs al servidor (`server/games-catalog.js`).** Un objecte per joc amb `id`, `available`, `defaults()`, `normalizeConfig(input)` i `validate(config, { songCount })`. `GET /api/games/catalog` el publica (id, nom, disponible, valors per defecte i límits) perquè el wizard no dupliqui constants. *Alternativa*: constants al client; descartada perquè els límits i valors per defecte ja viuen al servidor (`config.js`) i s'haurien de mantenir en dos llocs.

**2. Configuració del Bingo i límits.** `config = { rows, columns, numbersPerRow }`. Límits: files 1–6, columnes 3–15, caselles per fila 1–columnes. Regles d'enllaç: `rows × numbersPerRow ≥ columns` (cada columna necessita una cançó) i, quan es coneix `songCount`, `columns ≤ songCount` i `rows × numbersPerRow ≤ songCount`. Els valors per defecte continuen sent `BINGO_NUM_ROWS`/`BINGO_NUM_COLUMS`/5. Els límits són constants a `config.js` per poder ajustar-los. *Alternativa*: sense límit superior; descartada perquè un cartró enorme no es pot mostrar en mòbil ni generar (el backtracking de `cardPattern` creix amb files i combinacions).

**3. Persistència: dues columnes noves a `games`.** `game_type text not null default 'bingo'` i `game_config jsonb not null default '{}'`. `saveGame` les escriu i `hydrateGame` les llegeix; un `config` buit es normalitza amb els valors per defecte actuals, així les partides antigues continuen funcionant. *Alternativa*: guardar la configuració dins de `playlist_snapshot`; descartada, barreja dues coses i dificulta consultes.

**4. Els cartrons porten la seva graella.** `createCard(game, playerId)` llegeix `game.config` i `hydrateGame` fa servir `rows`/`columns` de la config de la partida (no de l'entorn). Per a partides antigues, el fallback és la config per defecte, que coincideix amb l'entorn amb què es van generar.

**5. Validació en dos nivells amb el mateix codi de regles.** El servidor valida a `POST /api/games` (400 amb missatge per camp). El client reaprofita els límits del catàleg i valida en viu; les regles dependents de la playlist (`songCount`) s'avaluen al pas 2 per desactivar playlists incompatibles. Es manté la validació existent a `start` (`createCard` pot fallar si, un cop carregades les cançons, els rangs per columna no tenen prou capacitat).

**6. Wizard com a vista única amb estat local.** Una vista `wizardView(gameId?)` a `app.js` amb un estat `{ step, gameType, config, playlist, gameId }`; els passos 1 i 2 només toquen estat local, i la sala es crea (POST) en confirmar el pas 2. El pas 3 és l'actual `setupView` sense selector de playlist (codi de sala, jugadors, botó d'inici, obrir pantalla) i s'hi arriba també amb `?setup=ID` per sobreviure a una recàrrega. La pantalla de TV s'obre en el clic de confirmar el pas 2 (necessita un gest de l'usuari). *Alternativa*: crear la sala al pas 1 i anar-la modificant amb PATCH; descartada, deixaria sales òrfenes quan l'organitzador abandona el wizard.

**7. `start` no canvia.** Continua acceptant `playlistId` opcional per compatibilitat, però el wizard ja no l'envia: la playlist queda fixada en crear la sala.

## Risks / Trade-offs

- [Combinacions de graella que `cardPattern` no resol, o que triguen] → els límits de la decisió 2 i el límit de 5000 intents existent; el pas `start` ja torna un 400 explicatiu si falla.
- [La validació amb `songCount` pot ser optimista: les cançons reals (p. ex. no reproduïbles o duplicades) poden ser menys] → l'error final de `start` es conserva i es mostra al pas 3.
- [Migració de Supabase no aplicada abans de desplegar] → la lectura (`select *`) tolera que faltin les columnes, però `saveGame` fallaria en escriure-les; la migració s'ha d'aplicar abans de desplegar (vegeu tasques).
- [Sales òrfenes si es tanca el navegador al pas 3] → ja existeix "Partides obertes"/tancar; no s'afegeix res nou.
- [Duplicar límits entre client i servidor] → es mitiga amb el catàleg (decisió 1).
