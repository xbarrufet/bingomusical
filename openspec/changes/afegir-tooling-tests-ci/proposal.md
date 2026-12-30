# Proposal

## Why

Els tests es llancen amb una llista escrita a mà a `scripts/run-tests.js`, i això ja ha fallat: `hitster-bso`, `hitster-music`, `hitster-music-catalog`, `hitster-soundtracks`, `hitster-custom` i `musicbrainz-service` no són a `test:all`. A més, `[simple] playlist-limits` falla des de fa temps sense que ningú ho vegi, perquè no hi ha CI, ni lint, ni formatter, ni tipus. Cal una xarxa de seguretat abans dels refactors grans que vénen (separar jocs de `game-service.js` i modularitzar el frontend).

## What Changes

- **Runner amb descobriment automàtic:** passar de `run-tests.js` a `node --test` (`node:test`), que descobreix tots els `scripts/**/*-test.js` sense llista manual. Cada fitxer continua executant-se en el seu propi procés, i no cal reescriure'n el contingut.
- **Suites per mode:** els tests que depenen del mode (p. ex. `persistence`, `auth` només a Supabase; `simple-mode` només al simple) es declaren al propi fitxer en lloc de a la llista central.
- **Tests de Hitster, `hitster-custom` i `musicbrainz-service`** passen a executar-se a `npm test` i a CI.
- **Arreglar `[simple] playlist-limits`:** el test comprova el límit del joc placeholder `hitster`, que és `hidden` i per tant no surt al catàleg públic; el test falla amb un `TypeError`. S'adapta el test, no el comportament de l'app.
- **Ports dels tests:** `persistence`, `vercel-health` i `wizard-config` comparteixen el port 3103, i altres usen ports fixos; es passen a port efímer perquè el runner pugui executar-los en paral·lel sense col·lisions.
- **Lint i formatter:** ESLint (configuració plana, regles recomanades) i Prettier, amb exclusió de `public/vendor/`, `tools/` i `node_modules/`.
- **CI amb GitHub Actions** (el remot és a GitHub): tests en mode `simple` i `supabase` (sense Supabase real), lint, `format:check` i `deploy:check`.
- **Tipus gradual:** un *spike* de `tsconfig` amb `checkJs` (sense emissió) sobre `server/` i `api/` per mesurar el cost; s'activa a CI només si el nombre d'errors és assumible, altrament queda com a script manual amb el recompte documentat.
- **Cap canvi de comportament de l'app ni de les rutes de Vercel.**

## Capabilities

### New Capabilities
Cap.

### Modified Capabilities
Cap. És tooling i infraestructura de desenvolupament; cap spec descriu proves ni CI (`platform-delivery` i `operating-modes` descriuen comportament de l'app, que no canvia). Per això el canvi declara `skip_specs: true`.

## Impact

- **Codi d'app:** cap. Només `scripts/`, configuració a l'arrel i `.github/workflows/`.
- **`package.json`:** nous `devDependencies` (`eslint`, `prettier`, `typescript`, `@types/node`) i scripts `test`, `lint`, `format:check`, `typecheck`. Els scripts `test:*` individuals es mantenen.
- **Desplegament:** Vercel instal·la també les `devDependencies` (lleugerament més lent, sense efecte en runtime). El `Dockerfile` ha de fer `npm ci --omit=optional --omit=dev` perquè la imatge no les inclogui.
- **Repositori:** un commit de format únic (amb `.git-blame-ignore-revs`) que tocarà molts fitxers.
- **Dependència:** requereix Node 22 a CI (el mateix que el `Dockerfile`).
