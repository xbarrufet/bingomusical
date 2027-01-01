# Tasks

## 1. Línia base

- [x] 1.1 Executar `npm test`, `npm run lint` i `npm run format:check` a la branca `renombrar-custom-a-hits` (verificació: tot en verd, 52 tests, 0 errors de lint).
- [x] 1.2 Desar la llista de referències amb `git grep -nEi "hitster-custom|hitsterCustom|isHitsterCustom|hitster-music|hitster_music|hitsterMusic|hitster/music|settings/music" -- . ':!openspec/changes' ':!supabase/migrations' ':!tools' ':!scripts/fixtures'` (verificació: la llista coincideix amb `design.md`; qualsevol fitxer extra s'afegeix a la fase que correspongui).

## 2. Tipus de joc `hitster-hits` i alias de lectura

- [x] 2.1 A `games-catalog.js`: entrada `hitster-hits` (abans `hitster-custom`), `hitsterHitsDefaults`/`Normalize`/`Validate`, `isHitsterHits`, i una funció exportada `canonicalGameType` que converteix `hitster-custom` en `hitster-hits` (verificació: test unitari de `canonicalGameType` i que `getGame('hitster-custom')` no existeix).
- [x] 2.2 Aplicar `canonicalGameType` a `hydrateGame` (Supabase) i a la càrrega de partides de `repositories-local`/`sqlite.js`, i actualitzar la condició del cartró 5×5 de `repositories-common.js` (verificació: test que desa una partida amb `gameType: 'hitster-custom'`, la recarrega i obté `hitster-hits` amb cartrons 5×5 i rondes intactes).
- [x] 2.3 Renombrar `createHitsterCustomGame` → `createHitsterHitsGame` (`hitster/game.js`, `game-service.js`), el literal de creació i la guarda de `custom-review.js` (renombrat a `hits-review.js`, amb `editHitsterHitsData` i `confirmHitsterHitsData` i els missatges «Hitster Hits»), i `isHitsterHits` a `game.js`, `game-support.js` i `hitster/rounds.js` (verificació: `POST /api/games` amb `hitster-hits` dóna 201; amb `hitster-custom` dóna 400 «Joc desconegut»; `npm test` en verd).
- [x] 2.4 Treure `hitster-music` de `lyricsMode` a `lyrics/lyrics.js` i posar-hi `hitster-hits` (verificació: `lyrics-test` actualitzat, en verd).
- [x] 2.5 Actualitzar els tests que fan servir el tipus (`hitster-custom-test` → `hitster-hits-test`, `lyrics-test`, `rounds-test`, `playlist-limits-test`, `wizard-config-test`, `wizard-form-test`, `game-service-exports-test`, `hitster-bso-domain-test`) i afegir el cas de compatibilitat d'una partida desada amb el tipus antic (verificació: `npm test` en verd i cap test menciona `hitster-custom` excepte el de compatibilitat i el del rebuig).

## 3. Catàleg de Hits: mòduls, taula i API

- [x] 3.1 Renombrar `server/db/hitster-music.js` → `hitster-hits.js`, `services/hitster-music-service.js` → `hitster-hits-service.js` i `routes/hitster-music.js` → `routes/hitster-hits.js`; `state.hitsterMusicTracks` → `hitsterHitsTracks`; `loadHitsterMusicTracks` → `loadHitsterHitsTracks` (verificació: `git grep -n "hitster-music\|hitsterMusicTracks" -- server` buit; el servidor carrega).
- [x] 3.2 Renombrar a `hitster/questions.js` les funcions `hitsterMusic*` → `hitsterHits*` (i els exports de `game-service.js`), deixant `kind: 'music'` tal com és amb un comentari que ho explica (verificació: `git grep -n hitsterMusic -- server scripts` buit; test de rondes en verd amb rondes desades `kind: 'music'`).
- [x] 3.3 Canviar la ruta de l'API a `/api/hitster/hits/*` a `api.js` i al router, i el codi d'error `hitster_music_catalog_error` → `hitster_hits_catalog_error` (verificació: `GET /api/hitster/hits/tracks` dóna 200 amb organitzador; `/api/hitster/music/tracks` dóna 404).
- [x] 3.4 SQLite: afegir una entrada al final de `MIGRATIONS` que fa `ALTER TABLE hitster_music_tracks RENAME TO hitster_hits_tracks` i actualitza `gameType` (`json_set` sobre `games.data`), i fer que les consultes de `sqlite.js` usin el nom nou (verificació: test a `sqlite-store-test` que migra una base amb una partida `hitster-custom` i una cançó, i comprova el nou nom de taula, el tipus nou i que reaplicar no canvia res).
- [x] 3.5 Renombrar els tests `hitster-music-test`, `hitster-music-catalog-test` a `hitster-hits-*` (i els fixtures de `netejar-repositori-i-estructura` es queden on són) i els scripts de `package.json` `test:hitster-music*` → `test:hitster-hits*` (verificació: `npm test` en verd; `package.json` no menciona `hitster-music`).

## 4. Migració de Supabase

- [x] 4.1 Crear `supabase/migrations/202701010003_rename_custom_to_hits.sql`: `update public.games set game_type = 'hitster-hits' where game_type = 'hitster-custom'`; renombrar la taula `hitster_music_tracks`, els índexs `hitster_music_tracks_active_idx` i `_year_idx` i el disparador `hitster_music_tracks_set_updated_at`, cadascun condicional; sense tocar les `_legacy` (verificació: s'aplica dues vegades seguides sense error; després, `select count(*) from games where game_type = 'hitster-custom'` dóna 0 i el catàleg de `/settings/hits` carrega).
- [x] 4.2 Actualitzar `db/hitster-hits.js` i `scripts/check-supabase.js` perquè usin `hitster_hits_tracks` (verificació: `git grep -n hitster_music_tracks -- server scripts` només retorna les migracions antigues i la taula `_legacy`).

## 5. Client

- [x] 5.1 Al wizard (`state.js`, `step1.js`, `step2.js`, `step3.js`): `isHitsterHits`, valor `hitster-hits`, text «Hitster Hits» al resum (verificació: `wizard-form-test` i `wizard-config-test` en verd; prova manual de crear una partida Hits i veure el resum).
- [x] 5.2 A `admin/hitster-admin.js` i `style-refinements.css`: `gameType === 'hitster-hits'`, ids i classes `hitster-custom-review*` → `hitster-hits-review*`, atributs `data-custom-review-*` → `data-hits-review-*` (verificació: `git grep -n "hitster-custom\|custom-review" -- public` buit; la consola mostra la revisió de dades a una partida Hits).
- [x] 5.3 A `settings.js` i `main.js`: totes les crides passen a `/api/hitster/hits/`, la ruta canònica és `/settings/hits` i `/settings/music` redirigeix amb `history.replaceState`; es treuen els ids `music-*` que ja no tinguin sentit i es puja la versió de cache dels dos service workers (verificació: `/settings/music` acaba a `/settings/hits` i la llista carrega, importa, edita i reprodueix; `frontend-modules-test` en verd).

## 6. Neteja, documentació i specs

- [x] 6.1 Actualitzar `README.md`, `docs/funcional.md` i `docs/tecnic.md` amb els noms i les rutes nous (verificació: `git grep -niE "hitster-custom|hitster custom|hitster-music|settings/music|hitster/music" -- README.md docs` només troba els alias i la migració, explicats).
- [x] 6.2 Corregir directament a les specs principals el que un delta no pot canviar: el `Purpose` de `openspec/specs/hitster-hits-catalog/spec.md` («Hitster Hits») i el títol de l'escenari «Revisió de dades de Hitster Custom» de `openspec/specs/domain-event-logging/spec.md` (i el text «Hitster Hits») (verificació: `git grep -n "Hitster Custom" -- openspec/specs` buit).
- [x] 6.3 Arxivar `afegir-hitster-musical` sense sincronitzar les specs: `openspec archive afegir-hitster-musical --skip-specs -y` (verificació: apareix a `openspec/changes/archive/` i no es crea cap spec `hitster-music-*` a `openspec/specs/`).
- [x] 6.4 Cerca final de restos: `git grep -nEi "hitster-custom|hitsterCustom|hitster-music|hitster_music|hitsterMusic|hitster/music|settings/music" -- . ':!openspec/changes' ':!supabase/migrations' ':!tools' ':!scripts/fixtures'` (verificació: només retorna `canonicalGameType`, els tests de compatibilitat i de rebuig, el comentari de `kind: 'music'`, la redirecció de `/settings/music` i les migracions).
- [x] 6.5 Executar `npm test`, `npm run lint`, `npm run format:check` i `openspec validate renombrar-custom-a-hits --strict` (verificació: tot en verd, sense errors).

## Workflow follow-up

- Aplicar la migració de Supabase **després** de desplegar el codi (vegeu `design.md`).
- Arxivar aquest change amb `/openspec-archive-change`.
- Continuar amb `unificar-revelado-rondas` i `afegir-lletra-hitster`.
