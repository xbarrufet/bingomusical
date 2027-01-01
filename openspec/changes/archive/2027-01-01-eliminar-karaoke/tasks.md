# Tasks

## 1. Línia base

- [x] 1.1 Executar `npm test` (o el conjunt de `test:*` i `lint`) abans de tocar res i anotar-ne l'estat (verificació: tot en verd o els fallos previs apuntats al missatge del primer commit).
- [x] 1.2 Llistar amb `git grep -il karaoke -- . ':!openspec/changes/archive'` el que queda per eliminar i desar la llista per comparar-la al final (verificació: la llista coincideix amb `design.md`; qualsevol fitxer extra s'afegeix a la tasca que correspongui).

## 2. Servidor: treure Karaoke del codi

- [x] 2.1 Esborrar `server/services/karaoke-service.js` i `server/db/karaoke-queue.js`, `karaoke-queue-local.js` i `karaoke-queue-supabase.js`, i treure `loadQueue` de `repositories-supabase.js` (verificació: `node -e "require('./server/api')"` carrega sense errors).
- [x] 2.2 A `routes/games.js`: treure `karaoke/play` de `TV_ACTIONS`, `karaokeActor`, la ruta `GET .../karaoke/search`, les de `karaoke/request`, `karaoke/cancel` i `karaoke/play`, i el cas `karaoke` del filtre de la ruta (verificació: `GET /api/games/:id/karaoke/search` i `POST .../karaoke/request` donen 404).
- [x] 2.3 A `games-catalog.js`: esborrar l'entrada `karaoke`, `isKaraoke` i la família `karaoke`; a `game-service.js` treure `createKaraokeGame`, `assertNotKaraoke` i la guarda de `cards` (`!isKaraoke`); a `game-support.js` esborrar `assertNotKaraoke` (verificació: `POST /api/games {gameType:'karaoke'}` dóna 400 «Joc desconegut: karaoke»; `git grep -n "isKaraoke\|assertNotKaraoke" -- server` no retorna res).
- [x] 2.4 A `game.js` esborrar `karaokeView` i el camp `karaoke` de la vista pública; a `config.js` treure `KARAOKE_MAX_QUEUE` (verificació: la vista pública d'una partida de Bingo no canvia, comprovada amb els tests de lifecycle existents).
- [x] 2.5 A `rounds.js` treure la branca `extra.karaoke` de `drawnItem` (`requestedBy`, `requestId`) i ajustar el comentari de la forma de la ronda (verificació: `rounds-test` reescrit sense el cas karaoke, en verd).
- [x] 2.6 A `spotify/client.js` esborrar `searchSpotifyTracks` i el seu export, i reanomenar `karaokeTrack` a `normalizeTrack` amb tots els usos (verificació: `git grep -n "karaokeTrack\|searchSpotifyTracks"` sense resultats; `spotify-track-lookup-test` i `external-logging-test` en verd).

## 3. Dades

- [x] 3.1 Crear `supabase/migrations/202701010002_drop_karaoke.sql`: `delete from public.games where game_type = 'karaoke'`, `drop function if exists` de `karaoke_enqueue` i `karaoke_take_next`, i `drop table if exists public.karaoke_requests`, amb un comentari que adverteixi que és irreversible (verificació: la migració s'aplica dues vegades seguides sense error sobre una BD de proves).
- [x] 3.2 A `db/sqlite.js`, fer que `purgeGames` esborri també les partides amb `json_extract(data, '$.gameType') = 'karaoke'` (verificació: test a `sqlite-store-test` que desa una partida `gameType: 'karaoke'` i comprova que desapareix en purgar).
- [x] 3.3 Actualitzar `scripts/check-supabase.js`: treure `karaoke_requests` de les taules i les crides RPC de Karaoke (verificació: el script no referencia Karaoke i la resta de comprovacions continuen passant).

## 4. Client: treure Karaoke de la UI

- [x] 4.1 Esborrar `public/js/karaoke.js` i `public/js/screen/karaoke-screen.js`; a `screen.js` treure l'import i el despatx per família; a `host.js` treure `karaokeAdminView` i l'entrada `karaoke` d'`ADMIN_VIEWS`; a `mobile.js` treure `karaokePlayerView` i els `isKaraoke`; a `core/games.js` treure `isKaraoke` i la família `karaoke` del comentari (verificació: `git grep -n "karaoke" -- public/js` només retorna el que s'especifica a 4.2–4.4).
- [x] 4.2 A `organizer-home.js` treure el botó `#home-karaoke`, el seu handler i l'import de `startKaraoke` (verificació: la portada mostra només «Nova partida» i les partides obertes; a 390 px d'amplada no hi ha desbordament).
- [x] 4.3 A `tv-controls.js` treure el mode barra, `focusKaraokePlay`, l'acció `play: 'karaoke/play'` i el seu botó, i la lògica `hidden: karaoke` (verificació: `smarttv-test` i `hitster-screen-test` en verd; a Bingo i Hitster els botons són els mateixos que abans).
- [x] 4.4 A `lyrics-zone.js` treure el paràmetre `karaoke`, `scrollPlain`, la insígnia «Lletra sense sincronitzar» i la branca `onLyricsKind(karaoke ? …)`; la lletra només text pla es mostra amb `fitPlain` (verificació: prova manual a Bingo amb una cançó sense lletra sincronitzada; `frontend-modules-test` en verd).
- [x] 4.5 Esborrar el CSS de Karaoke de `styles.css` (bloc `/* Karaoke */`) i de `style-refinements.css` (`.home-karaoke` i les referències en selectors compartits de les línies 127–128 i 351–353), sense tocar `is-plain` (verificació: `git grep -n karaoke -- public/*.css` buit; captura de la portada i de la TV de Bingo sense canvis visuals).
- [x] 4.6 Treure `/js/karaoke.js` i `/js/screen/karaoke-screen.js` de les llistes d'assets de `player-sw.js` i `admin-sw.js` i pujar la versió de les dues caches (verificació: `git grep -n karaoke -- public/*-sw.js` buit; els noms de cache canvien).

## 5. Tests

- [x] 5.1 Esborrar `scripts/karaoke-test.js` i `scripts/karaoke-tv-logging-test.js`, i treure `test:karaoke` de `package.json` (i del workflow de CI si hi és) (verificació: `npm test` no referencia cap fitxer inexistent).
- [x] 5.2 Reescriure els casos de Karaoke que cobrien codi comú: `local-persistence-test` (persistència de la partida i de les lletres sense la cua), `game-events-logging-test` (`game.created` amb Descobriment), `rounds-test` (`drawnItem` sense `extra.karaoke`), `sqlite-store-test` (sense `require('./server/db/karaoke-queue')`), `hitster-screen-test` (sense l'assert de `karaokeScreenView`) i `admin-console-test` (sense `public/js/karaoke.js`) (verificació: cada test en verd i cap conserva la cobertura que tenia del codi comú).
- [x] 5.3 Executar tot el conjunt de tests, `npm run lint` i `npm run format:check` (verificació: tot en verd; `git grep -il karaoke -- . ':!openspec/changes/archive' ':!supabase/migrations' ':!openspec/changes/eliminar-karaoke'` només retorna `docs/`, `README.md` i les specs que s'editen a la secció 6).

## 6. Documentació i specs

- [x] 6.1 Actualitzar `README.md` (llista de migracions i descripció), `docs/funcional.md` i `docs/tecnic.md`: treure les taules de la família i dels endpoints de Karaoke, `karaoke_requests` del model de dades, els esdeveniments `karaoke.*`, `test:karaoke` i el diagrama de serveis (verificació: `git grep -ni karaoke -- README.md docs` només troba la menció de la migració a l'historial, si s'hi deixa).
- [x] 6.2 Corregir el `Purpose` de `openspec/specs/admin-game-console/spec.md` perquè no esmenti Karaoke (no es pot fer via delta) (verificació: el Purpose llista Bingo, Descobriment i Hitster).
- [x] 6.3 Executar `openspec validate eliminar-karaoke --strict` (verificació: sense errors ni avisos).

## Workflow follow-up

- Arxivar el change amb `/openspec-archive-change`: les tres specs `karaoke-*` queden sense requisits i s'han d'eliminar del directori `openspec/specs/`.
- Desplegar el codi i, després, aplicar la migració (vegeu el pla de migració a `design.md`).
- Continuar amb `renombrar-custom-a-hits`, `unificar-revelado-rondas` i `afegir-lletra-hitster`.
