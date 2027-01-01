# Design

## Context

Hi ha dues famílies de codi barrejades sota el nom «local»:

- **Mode local** (`BINGO_MODE=local`): auth propi, SQLite, credencials de Spotify a SQLite, `secrets.json`, front `modes/local.js`, Dockerfile. Tot això s'elimina (vegeu proposal.md).
- **Estat en memòria** (`Map`s de `state.js`): és la cache viva de partides que fan servir els serveis en **tots** els modes, i el fallback quan Supabase no està configurat (els tests). Aquest s'ha de conservar.

Avui `repositories-local.js` i `tv-sessions-local.js` barregen ambdues coses: memòria + escriptura opcional a SQLite (`if (store)`). Les costures (`organizer-auth.js`, `credentials.js`, `tv-sessions.js`, `repositories.js`) escullen entre `*-local` i `*-supabase`. `repositories.js` ja exporta els `Map`s de la implementació local també en mode Supabase. Els tests corren amb `BINGO_MODE=local` + `BINGO_TEST_AUTH_BYPASS=1` i sense variables de Supabase, i el bypass ja existeix a `supabase-auth.js`.

## Goals / Non-Goals

**Goals:**
- Deixar un sol camí d'execució (Supabase amb fallback en memòria per a tests) sense cap consulta de mode.
- Que els tests existents continuïn cobrint la mateixa lògica de joc sense `BINGO_MODE`.

**Non-Goals:**
- Migrar o exportar dades de `data/bingo.sqlite`.
- Reestructurar la cache en memòria ni els serveis de joc.
- Oferir una alternativa sense Supabase per a desenvolupament.

## Decisions

1. **Eliminar `server/mode.js` en lloc de deixar-lo amb un sol valor.** Sense valors alternatius, `isLocal`/`isSupabase` són codi mort. `supabase.js` deixa de dependre d'`isSupabase`: el client es crea si hi ha `SUPABASE_URL` i clau secreta. Alternativa descartada: mantenir `mode.js` «per si de cas» (manté superfície i confusió).
2. **Reanomenar `repositories-local.js` → `repositories-memory.js`** (i `tv-sessions-local.js` → `tv-sessions-memory.js`), traient-ne tot el codi SQLite. El nom reflecteix el que és de debò (fallback i cache) i evita que «local» segueixi evocant el mode eliminat. `repositories-exports-test.js` i les costures s'actualitzen.
3. **Costures simplificades.** `organizer-auth.js` i `credentials.js` desapareixen com a costures: es converteixen en reexportacions directes de `supabase-auth` i `credentials-supabase` (o es fonen amb ells) per no tocar tots els `require` en aquest canvi. Es prefereix la reexportació d'una línia i un fitxer menys a moure imports per tot el servidor.
4. **`secrets.js`: claus sempre obligatòries.** S'elimina `localSecrets()` i la lectura/escriptura de `data/secrets.json`; `requiredKey` només llegeix l'entorn. Els tests que depenen de claus generades passen a definir-les a l'entorn.
5. **Tests: treure `BINGO_MODE` i `only-mode`.** Els tests que fan `process.env.BINGO_MODE = 'local'` perden aquesta línia (sense `SUPABASE_URL` el servidor ja cau a memòria amb el bypass). `scripts/helpers/only-mode.js` s'elimina juntament amb els seus usos. Els scripts `test:local`/`test:supabase-mode` es fonen en un sol `test`, i el CI deixa la matriu.
6. **Endpoint `GET /api/mode` eliminat** (cap client del front el consumeix). Alternativa: deixar-lo retornant sempre `supabase`; es descarta per no mantenir una API sense ús.
7. **Migracions de Supabase (`supabase/migrations`) no es toquen**; en particular la de `hitster-custom` → `hitster-hits` continua aplicant-se només a Postgres.
8. **Specs.** `local-accounts` i `operating-modes` queden sense requisits (REMOVED). Quan s'arxivi el change, `operating-modes` queda buit i es pot esborrar la carpeta; les claus de xifratge obligatòries ja són a `spotify-integration`.

## Risks / Trade-offs

- [Sense mode local no es pot desenvolupar ni demostrar l'app sense Supabase] → Documentar al README com crear un projecte Supabase de desenvolupament; els tests continuen sense Supabase gràcies al fallback en memòria.
- [Un test que depenia del comportament SQLite (reinici, purga) deixa de tenir cobertura] → És cobertura d'un codi que s'elimina; els tests de persistència de Supabase (`persistence-test`) es mantenen.
- [`@supabase/supabase-js` passa de dependència opcional a obligatòria] → Moure'l a `dependencies` i regenerar `package-lock.json`.
- [Referències oblidades a `isLocal`/`BINGO_MODE`] → Tasca de verificació final amb `grep` que no en quedi cap, a més de lint i la suite completa.
- [Dades a `data/bingo.sqlite` de qui n'hagi fet ús quedaran orfes] → Acceptat: no hi ha usuaris del mode local; es pot esborrar el fitxer a mà.

## Migration Plan

Un sol PR a `main`. Passos d'ordre: (1) retocar els tests perquè no depenguin del mode, (2) eliminar codi i costures, (3) eliminar tests exclusius, (4) infra i docs. Rollback: revertir el PR; no hi ha canvis d'esquema ni de dades.
