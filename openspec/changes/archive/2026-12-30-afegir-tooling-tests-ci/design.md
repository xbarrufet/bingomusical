# Design

## Context

Estat actual verificat (motivació a proposal.md):

- `scripts/` té 36 fitxers: ~32 `*-test.js` autònoms (usen `assert` i surten amb codi ≠ 0 si fallen) més `run-tests.js`, `vercel-deploy-check.js` i `check-supabase.js`. No usen cap framework.
- `run-tests.js` llança cada test amb `spawnSync`, posant `BINGO_MODE` i, en alguns, les variables de Supabase buides. La llista és manual i diferent per mode.
- `[simple] playlist-limits` falla amb `Cannot read properties of undefined (reading 'playlistLimits')`: el test fa `catalog.games.find(id === 'hitster')`, però el joc `hitster` és `hidden: true` (placeholder «encara no està disponible») i `publicCatalog()` el filtra.
- Ports: `persistence`, `vercel-health` i `wizard-config` fan servir el 3103; altres, 3102, 3104, 3114, 3127 i 3138. 9 tests ja usen `listen(0)`.
- La base de codi és molt densa: `public/app.js` té 130 línies de més de 200 caràcters; `game-service.js` en té 29 de més de 160.
- El remot és `github.com/xbarrufet/bingomusical`, no hi ha `.github/`, ni ESLint, ni Prettier, ni `tsconfig`, ni `engines`.
- `vercel-deploy-check.js` exigeix variables de Supabase i de Spotify i falla sense elles (només hi ha `config.env` local, ignorat per git).
- El `Dockerfile` fa `npm ci --omit=optional` amb `NODE_ENV=production`.

## Goals / Non-Goals

**Goals:**
- `npm test` executa tots els tests existents, descoberts automàticament, per mode.
- Tot el que passa a la suite passa també a CI abans de cada desplegament.
- Lint i format comprovats a CI.
- Mesurar el cost dels tipus sense bloquejar res.

**Non-Goals:**
- Reescriure els tests amb `describe`/`it`; continuen sent scripts amb `assert`.
- Tocar el codi de l'app (salvant el que el lint marqui com a error real, vegeu riscos).
- Formatar `public/` (es reescriurà a `modularitzar-frontend`).
- Provar contra un Supabase real a CI (`test:supabase` queda manual).
- Eliminar el placeholder `hitster` del catàleg (és codi mort, però canvia el missatge d'error de `gameType: 'hitster'`; fora d'abast).

## Decisions

1. **`node --test` sense reescriure els tests.** Node tracta cada fitxer coincident amb `*-test.js` com un test: es passa si surt amb codi 0, i s'executa en un procés propi, igual que ara. Alternativa: migrar a `describe`/`it` (millor informe, però 2.300 línies de reescriptura i risc alt); es pot fer fitxer a fitxer més endavant. Es fa servir `node --test "scripts/**/*-test.js"` (glob compatible amb Node 22).
2. **Mode per fitxer, no per llista.** Els tests que només tenen sentit en un mode ho declaren al principi i es salten (`process.exit(0)` amb missatge) si `BINGO_MODE` no coincideix; `npm test` el posa via entorn (`BINGO_MODE=simple` i `supabase` en dues execucions, amb les variables de Supabase buides com ara). Alternativa: mantenir un mapa nom→mode en un JSON; descartada perquè reintrodueix la llista manual. `persistence` és una prova d'integració que necessita un Supabase **real**: `npm test` buida les variables de Supabase i la salta (abans només passava si hi havia `config.env`); es manté a `npm run test:persistence`. Cal mantenir les dues suites actuals (simple: 20 tests; supabase: 20) i afegir-hi els nous.
3. **Execució en paral·lel amb un port únic per test.** Els tests que arrenquen `server.js` o un servidor fill necessiten saber el port abans d'arrencar; es mantenen ports fixos però **únics** (s'ha corregit la col·lisió 3103 ×3 i 3112/3113 entre `lyrics` i `mode`). Un port efímer exigiria refactoritzar l'arrencada dels fills sense benefici real. Si apareix alguna col·lisió impossible d'evitar, `--test-concurrency=1` és el pla B (més lent, més segur).
4. **`playlist-limits`: s'arregla el test.** El test assumeix que `hitster` és al catàleg públic; ja no hi és. S'ajusta per validar `hitster-bso`, `hitster-music` i `hitster-custom` (tots amb límit `null`) i que `hitster` (placeholder) no es publica. No es toca `games-catalog.js`.
5. **ESLint (config plana) amb `eslint:recommended`.** Entorn Node CommonJS per a `server/`, `api/`, `scripts/` i entorn navegador per a `public/`. Les regles que facin soroll sobre codi existent (p. ex. `no-unused-vars` en paràmetres) s'han de posar com a `warn` en lloc de corregir tot de cop; es tanquen els errors reals. Alternativa: Biome (una sola eina, més ràpid); descartada per ara perquè Prettier+ESLint són l'estàndard i el que més gent coneix.
6. **Prettier amb un commit de format únic.** Com que el codi és molt dens, formatar-lo genera un diff enorme. Per això: (a) només s'aplica a `server/`, `api/`, `scripts/` i fitxers de config; `public/` s'exclou fins que es modularitzi el frontend; (b) es fa en un commit propi, sense canvis de lògica i amb tests verds abans i després; (c) el hash es registra a `.git-blame-ignore-revs`. Alternativa: només `format:check` en fitxers nous; descartada perquè el format mai no convergiria.
7. **CI a GitHub Actions amb Node 22** (el del `Dockerfile`). Jobs: `lint` (ESLint + Prettier check), `test` amb matriu `mode: [simple, supabase]` i `deploy-check`. Sense secrets: `deploy:check` s'executa amb valors fictius no-placeholder, de manera que només valida els fitxers requerits i la forma de la configuració, no les variables reals de Vercel. S'ha de documentar així per no donar una falsa seguretat. Alternativa: separar la comprovació de fitxers de la d'entorn en dos scripts; es descarta per no canviar el script existent ara.
8. **Tipus: només un *spike*.** `tsconfig.json` amb `allowJs`, `checkJs`, `noEmit`, `strict: false` i `include` de `server/` i `api/`. Es mesura el recompte d'errors. Regla de decisió: si són pocs (<50, i corregibles sense canviar lògica), s'activa a CI; si no, es deixa com a script manual i el recompte es documenta com a línia base, sense bloquejar CI. Alternativa: TypeScript complet; fora d'abast.
9. **`Dockerfile` i Vercel.** El `Dockerfile` passa a `npm ci --omit=optional --omit=dev`. A Vercel no cal fer res: instal·la les `devDependencies` però no afecten el runtime ni la mida de la Function (el traçat només segueix els `require`).

## Risks / Trade-offs

- [El format massiu amaga errors o dificulta `git blame`] → Commit únic, sense lògica, tests verds abans i després, i `.git-blame-ignore-revs`.
- [El lint troba errors reals i la correcció toca codi de l'app] → Només es corregeixen errors inequívocs i trivials (p. ex. variable no definida); la resta es registra com a `warn` i es porta a una tasca posterior. Cap canvi de comportament.
- [Els tests en paral·lel exposen col·lisions de ports o d'estat compartit (fitxers com `data/spotify-token.json`)] → Ports efímers; si falla, `--test-concurrency=1`.
- [Les `devDependencies` allarguen la instal·lació a Vercel] → Mínim (4 paquets); acceptable.
- [`deploy:check` a CI amb valors fictius dóna falsa seguretat] → Documentat; el desplegament real es continua verificant a la Preview de Vercel.
- [Tests que es "salten" per mode poden amagar que no s'executen mai] → L'informe de `node --test` mostra el recompte; CI comprova que cada mode n'executa almenys N (el recompte actual).
