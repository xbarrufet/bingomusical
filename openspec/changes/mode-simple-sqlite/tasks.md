## 1. Magatzem SQLite

- [x] 1.1 Crear `server/db/sqlite.js`: obertura mandrosa de `node:sqlite` (`DatabaseSync`) amb `BINGO_SQLITE_PATH` (per defecte `data/bingo.sqlite`, `:memory:` si `NODE_ENV=test`), creació del directori, WAL, migracions per `PRAGMA user_version` i les taules `games`, `lyrics_cache` i `tv_sessions`; funcions `loadGames`, `saveGameRow`, `purge`, lletres i TV. Afegir `engines.node >= 22.13` a `package.json`. Verificar amb un test nou (`sqlite-store-test`) de creació, migració i purga, i que `require('server/mode')` en mode supabase no el carrega.

## 2. Repositoris: façana i dues implementacions

- [x] 2.1 Dividir `server/db/repositories.js` en `repositories-supabase.js` (només Supabase) i `repositories-local.js` (`Map`s + persistència SQLite si `isSimple`), i deixar `repositories.js` com a façana amb exactament les mateixes exportacions; afegir un test que en fixi la superfície. Verificar `npm test` en els dos modes.
- [ ] 2.2 Persistir a `saveGame`, `writeLyricsCache` i (llegat) res més; a l'arrencada, purgar i carregar les partides al `Map`; revisar que cada mutació de partida (inclosa `karaokeQueue`) és seguida d'un `saveGame`. Verificar amb un test de reinici (Bingo, Hitster i Karaoke) amb un fitxer temporal.

## 3. Sessions de TV i cua de Karaoke

- [ ] 3.1 Dividir `server/db/tv-sessions.js` en façana + `-supabase` + `-local` i persistir a SQLite la creació, la vinculació i l'esborrat; verificar `test:tv-sessions`, `test:smarttv` i que una TV vinculada sobreviu a un reinici.
- [ ] 3.2 Dividir `server/db/karaoke-queue.js` en façana + `-supabase` + `-local` (la cua local viu a `game.karaokeQueue` i es desa amb la partida); verificar `karaoke-test` en els dos modes.

## 4. Entorn, documentació i verificació

- [ ] 4.1 Afegir `BINGO_SQLITE_PATH=:memory:` als scripts `test:simple` (i `test:all` si cal), `BINGO_SQLITE_PATH=/data/bingo.sqlite` al `Dockerfile`, i el test de reinici complet (arrencar, crear partida i sessió de TV, aturar, tornar a arrencar); verificar `npm test`, `npm run lint` i `npm run format:check`.
- [ ] 4.2 Actualitzar `docs/tecnic.md` (capa de dades, variable `BINGO_SQLITE_PATH`, Node ≥ 22.13, tests nous i mínim de CI) i `README.md` (mode simple i volum); actualitzar el mínim de tests a `.github/workflows/ci.yml`.
- [ ] 4.3 Pujar una branca i verificar els 4 jobs de CI (la matriu inclou el mode supabase sense SQLite) i la Preview de Vercel (`/api/health`, `/api/mode`); prova manual en local: crear una partida, reiniciar `node server.js` i recuperar-la des de «Partides obertes».

## Workflow follow-up

- Un commit local per grup (1 a 3 i 4); pujar la branca només amb aprovació i arxivar el change (sincronitzant els deltes d'`operating-modes` i `game-lifecycle`) quan la Preview sigui verda.
