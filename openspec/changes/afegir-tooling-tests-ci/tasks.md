# Tasks

## 1. Arreglar el test fallat i unificar ports

- [x] 1.1 Adaptar `scripts/playlist-limits-test.js`: comprovar que `hitster-bso`, `hitster-music` i `hitster-custom` tenen `playlistLimits` `null` i que el placeholder `hitster` no surt al catàleg públic; verificar amb `BINGO_MODE=simple node scripts/playlist-limits-test.js` (surt amb codi 0).
- [x] 1.2 Passar `persistence`, `vercel-health`, `wizard-config` (port 3103) i la resta de tests amb port fix (3102, 3104, 3114, 3127, 3138) a un port únic per fitxer (calia també treure la col·lisió `mode`/`lyrics` als ports 3112 i 3113); verificar executant-los junts en paral·lel (`node --test` amb tots) sense `EADDRINUSE`.

## 2. Runner `node:test`

- [x] 2.1 Afegir als tests exclusius d'un mode (`persistence`, `auth`, `spotify-*`, `simple-mode`...) una guarda inicial que els salti amb un missatge si `BINGO_MODE` no coincideix; verificar que cada un surt amb codi 0 en el mode que no li correspon.
- [x] 2.2 Afegir els scripts `test` (execució `simple` + `supabase` amb Supabase buit via `node --test "scripts/**/*-test.js"`), `test:simple` i `test:supabase-mode` a `package.json`; verificar que el recompte de tests executats és com a mínim el de la línia base (20 a `simple`, 20 a `supabase`) més els 6 de Hitster/MusicBrainz.
- [x] 2.3 Eliminar `scripts/run-tests.js` i redirigir `test:all`, `test:simple` i `test:supabase-mode` al runner nou; verificar `npm run test:all` i `npm test` verds als dos modes.
- [x] 2.4 Actualitzar la secció «Proves» de `docs/tecnic.md` i la del `README.md` (ordres, descobriment automàtic, com afegir un test nou); verificar que les ordres documentades s'executen tal com s'escriuen.

## 3. Lint

- [x] 3.1 Afegir `eslint` com a `devDependency` i `eslint.config.js` (entorn Node per a `server/`, `api/`, `scripts/`; entorn navegador per a `public/`; ignora `public/vendor/`, `tools/`, `node_modules/`); verificar `npm run lint` s'executa.
- [x] 3.2 Corregir només els errors inequívocs que no canvien comportament i rebaixar a `warn` les regles sorolloses; verificar que `npm run lint` surt amb codi 0 i que `npm run test:all` continua verd.
- [x] 3.3 Documentar el recompte de `warn` que queda com a línia base a `docs/tecnic.md`; verificar que el nombre coincideix amb la sortida de `npm run lint`.

## 4. Formatter

- [x] 4.1 Afegir `prettier`, `.prettierrc` i `.prettierignore` (exclou `public/`, `tools/`, `openspec/`, `node_modules/`, `supabase/`, `*.json` de dades) i els scripts `format` i `format:check`; verificar que `npm run format:check` llista els fitxers a canviar sense modificar-ne cap.
- [ ] 4.2 Executar `npm run format` en un commit propi, sense canvis de lògica; verificar `npm run test:all` verd abans i després, i que `git diff -w --stat` només té canvis d'espais i salts de línia o `git diff --ignore-all-space --ignore-blank-lines` és buit en lògica revisada per mostreig.
- [ ] 4.3 Crear `.git-blame-ignore-revs` amb el hash del commit de format i documentar `git config blame.ignoreRevsFile .git-blame-ignore-revs` al README; verificar que `git blame --ignore-revs-file .git-blame-ignore-revs server/game.js` salta aquell commit.

## 5. CI

- [x] 5.1 Crear `.github/workflows/ci.yml` amb Node 22 i jobs `lint` (ESLint + `format:check`), `test` (matriu `mode: [simple, supabase]`) i `deploy-check` (valors fictius no-placeholder); verificar el YAML amb `npx --yes @action-validator/cli` o executant el workflow en una branca.
- [x] 5.2 Fer que el job `test` comprovi un nombre mínim de tests executats per mode i falli si baixa; verificar localment que si s'afegeix una guarda errònia el recompte falla.
- [x] 5.3 Actualitzar `Dockerfile` a `npm ci --omit=optional --omit=dev` i verificar que `node server.js` arrenca amb el contingut que copia el `Dockerfile` (carpeta temporal) i que `/api/health` respon; verificar que no es fa servir cap `devDependency` en runtime.
- [x] 5.4 Documentar a `docs/tecnic.md` què valida i què NO valida el `deploy-check` de CI; verificar que el text coincideix amb el que fa el job.
- [ ] 5.5 Pujar la branca i verificar que els tres jobs passen a GitHub Actions i que la Preview de Vercel continua desplegant-se.

## 6. Tipus (spike)

- [x] 6.1 Afegir `typescript` i `@types/node` com a `devDependencies`, `tsconfig.json` (`allowJs`, `checkJs`, `noEmit`, `strict: false`, `include` de `server/` i `api/`) i l'script `typecheck`; verificar que s'executa i anotar el recompte d'errors.
- [x] 6.2 Aplicar la regla de decisió del disseny: si hi ha menys de 50 errors corregibles sense canviar lògica, corregir-los i afegir `typecheck` al job `lint`; si no, deixar-lo com a script manual i documentar el recompte a `docs/tecnic.md`. Verificar que `npm run test:all` continua verd en ambdós casos.

## Workflow follow-up

- Comprovar que no hi ha PRs oberts abans del commit de format (4.2).
- Arxivar el canvi un cop els jobs de CI siguin verds a `main`.
