# Proposal

## Why

El repositori barreja el codi de l'app amb material que no en forma part (`exploratory/`, `ux-captures/` de 28 MB, un `.pyc` versionat) i `server/` acumula 8 fitxers de Spotify, lletres i reproducció escampats a l'arrel, sense agrupar per domini. Això dificulta navegar, revisar i fer els refactors següents (separar jocs, modularitzar el frontend). És el pas de menys risc i el que desbloqueja la resta.

## What Changes

- Moure `exploratory/` (scripts Python, CSV font i JSON del catàleg) a `tools/catalog-prep/`, fora de l'àrea de l'app; eliminar el `.pyc` versionat i ignorar `__pycache__/`.
- Moure els dos JSON de MusicBrainz que fan servir `hitster-music-test.js` i `hitster-music-catalog-test.js` a `scripts/fixtures/` perquè els tests no depenguin d'una carpeta exploratòria.
- Deixar de versionar `ux-captures/` (17 fitxers, 28 MB) i afegir-lo a `.gitignore`; l'historial de git les conserva.
- Reorganitzar `server/` per domini, amb canvi de camins però sense canvi de codi funcional:
  - `server/spotify/`: `client.js` (ara `spotify.js`), `config.js`, `credentials.js`, `credentials-simple.js`, `credentials-supabase.js`, `secrets.js`.
  - `server/lyrics/`: `lyrics.js`, `lrclib-client.js`, `playback.js` (el rellotge que sincronitza les lletres).
- Actualitzar tots els `require` (servidor, `scripts/` i tests), `docs/tecnic.md` i el README.
- Confirmar que Vercel (`vercel.json`, `api/index.js`) i Docker (`Dockerfile`, `.dockerignore`) segueixen funcionant.

No hi ha canvis de comportament ni d'API: **cap canvi trencador**.

## Capabilities

### New Capabilities
Cap.

### Modified Capabilities
Cap. És un refactor pur d'estructura de fitxers; per això el canvi declara `skip_specs: true`.

## Impact

- **Codi:** ~20 fitxers de `server/` i `scripts/` canvien només camins d'import; `docs/tecnic.md` i `README.md` s'actualitzen.
- **Desplegament:** Vercel empaqueta el que `api/index.js` requereix (traça estàtica); `vercel.json` `includeFiles` només cobreix `public/modes/**` i no s'ha de veure afectat. Docker copia `server/` sencer.
- **Tests:** `hitster-music*-test.js` canvien la ruta dels fixtures; la resta, només imports.
- **Repositori:** el clon és més lleuger a partir d'aquest commit (l'historial no es reescriu).
