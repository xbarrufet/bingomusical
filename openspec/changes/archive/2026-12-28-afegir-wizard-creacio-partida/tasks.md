# Tasks

## 1. Catàleg de jocs i configuració al servidor

- [x] 1.1 Afegir a [server/config.js](server/config.js) els límits de la graella (files 1–6, columnes 3–15) i `bingoNumbersPerRow()` per defecte 5; verificar amb un test unitari que els valors per defecte coincideixen amb els d'avui (3, 9, 5) i que un entorn invàlid cau al valor per defecte.
- [x] 1.2 Crear `server/games-catalog.js` amb el registre de jocs (`bingo` disponible, `hitster` no disponible), `normalizeConfig` i `validate(config, { songCount })` amb les regles del disseny; verificar amb tests de casos vàlids i invàlids (caselles > columnes, cartró < columnes, columnes > cançons, valors no enters, `hitster`).
- [x] 1.3 Afegir `GET /api/games/catalog` (autenticat) a [server/routes/games.js](server/routes/games.js) que retorni jocs, disponibilitat, valors per defecte i límits; verificar amb una petició que retorna el Bingo disponible i el Hitster no.

## 2. Persistència i generació de cartrons

- [x] 2.1 Crear la migració `supabase/migrations/202612270005_game_type_config.sql` amb `game_type` i `game_config` a `games` (valors per defecte `bingo` i `{}`); verificar que s'aplica sobre l'esquema existent sense errors.
- [x] 2.2 Fer que `saveGame` escrigui `game_type`/`game_config` i `hydrateGame` els llegeixi (config buida → valors per defecte) i que els cartrons rehidratats usin `rows`/`columns` de la configuració de la partida a [server/db/repositories.js](server/db/repositories.js); verificar amb el test de persistència (`scripts/persistence-test.js`) que una partida antiga i una amb config no per defecte tornen amb la mateixa graella.
- [x] 2.3 Fer que `createCard`/`cardPattern` de [server/game.js](server/game.js) usin `game.config` (files, columnes, caselles per fila) en lloc de l'entorn i el 5 fix; verificar amb tests que 4×8×4 genera cartrons correctes, que 3×9×5 manté el comportament d'abans i que una fila plena omple totes les caselles.
- [x] 2.4 Fer que `publicGame` retorni `gameType` i `config`; verificar que la resposta de `GET /api/games/:id` els inclou en totes les audiències.

## 3. Creació de partida amb configuració

- [x] 3.1 Fer que `POST /api/games` accepti `gameType` i `config`, els normalitzi i validi (400 amb missatge per camp, incloent `songCount` de la playlist) i els desi a la partida; verificar amb `scripts/smoke-test.js` ampliat: creació per defecte, creació 4×8×4, `hitster` rebutjat, configuració incompatible rebutjada.
- [x] 3.2 Comprovar que `start` i `join` generen cartrons amb la graella de la partida per a un joc 4×8×4 i que el cas per defecte no canvia; verificar amb `scripts/late-join-test.js` o un test equivalent.

## 4. Wizard al frontend

- [x] 4.1 Crear la vista `wizardView` a [public/app.js](public/app.js) amb l'estat `{ step, gameType, config, playlist, gameId }`, l'indicador de passos i la navegació Enrere/Següent; fer que "Nova Partida" de `home()` hi navegui en lloc de crear la sala; verificar manualment que el botó obre el pas 1 i no crea cap sala.
- [x] 4.2 Implementar el pas 1 (targetes de joc amb Hitster desactivat "Aviat", camps files/columnes/caselles per fila, validació en viu, total de cançons i previsualització de la graella) a [public/app.js](public/app.js) i [public/styles.css](public/styles.css); verificar manualment els tres escenaris d'error de validació i els valors inicials 3/9/5.
- [x] 4.3 Implementar el pas 2 (llista de playlists amb càrrega, desactivades amb motiu les incompatibles amb la configuració o la mida, missatge si n'hi ha cap); verificar amb una playlist curta i una de compatible.
- [x] 4.4 Crear la sala en confirmar el pas 2 (POST amb joc, config i playlist, obrint la pantalla de TV a PC) i mostrar el pas 3 reaprofitant el contingut de `setupView` sense el selector de playlist; fer que `?setup=ID` reobri el pas 3; verificar manualment crear la sala, veure el codi, recarregar i continuar a la mateixa sala, i que un error de creació manté les opcions.
- [x] 4.5 Adaptar el wizard a l'entrada mòbil (`/admin/mobile`) amb estils responsive; verificar en amplada d'uns 390 px que no hi ha desplaçament horitzontal i que tots els passos són usables.

## 5. Documentació i verificació integral

- [x] 5.1 Actualitzar [README.md](README.md) (nou flux de creació, configuració del Bingo i valors per defecte per entorn) i `config.example copy.env` si calen noves variables; verificar que la documentació coincideix amb el comportament real.
- [x] 5.2 Executar tots els scripts de [scripts/](scripts/) (`npm test` o equivalents) i un recorregut complet manual: wizard → sala → jugador entra → inici → extreure cançó, amb la configuració per defecte i amb una de personalitzada; verificar que tot passa.

## Workflow follow-up

- Aplicar la migració de Supabase abans de desplegar a Vercel.
- Arxivar el canvi un cop revisat.
