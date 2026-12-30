# Tasks

## 1. Línia base

- [x] 1.1 Executar `npm run test:all` abans de tocar res i desar el resultat; verificar que tot és OK (si no, anotar els fallos preexistents).

## 2. Netejar el repositori

- [x] 2.1 `git mv exploratory tools/catalog-prep`, esborrar `__pycache__/` i el `.pyc` versionat, i afegir `__pycache__/` i `*.pyc` a `.gitignore`; verificar amb `git ls-files | grep -E "pyc|DS_Store"` que no en queda cap.
- [x] 2.2 Actualitzar al `.gitignore` les rutes `exploratory/.tmdb_cache.json` i `exploratory/hister/.musicbrainz_cache.json` a `tools/catalog-prep/...`; verificar amb `git status` que no apareixen caches com a fitxers nous.
- [x] 2.3 Copiar `HITSTER_-_Bingo_Español.json` i `HITSTER_TEMAZOS.json` a `scripts/fixtures/` i actualitzar `hitster-music-test.js` i `hitster-music-catalog-test.js`; verificar que `npm run test:hitster-music` i `npm run test:hitster-music-catalog` passen.
- [x] 2.4 `git rm -r --cached ux-captures` i afegir `ux-captures/` a `.gitignore`; verificar que `git ls-files ux-captures` és buit i que els fitxers continuen al disc.

## 3. Agrupar `server/` per domini

- [x] 3.1 Crear `server/spotify/` amb `git mv` de `spotify.js`→`client.js`, `spotify-config.js`→`config.js`, `spotify-credentials.js`→`credentials.js`, `spotify-credentials-simple.js`→`credentials-simple.js`, `spotify-credentials-supabase.js`→`credentials-supabase.js` i `spotify-secrets.js`→`secrets.js`, i corregir els `require` interns; verificar amb `node -e "require('./server/spotify/client')"`.
- [x] 3.2 Crear `server/lyrics/` amb `git mv` de `lyrics.js`, `lrclib-client.js` i `playback.js`, i corregir els `require` interns; verificar amb `node -e "require('./server/lyrics/lyrics')"`.
- [x] 3.3 Actualitzar els imports a `server/` (`http.js`, `game.js`, `routes/*`, `services/*`) i a `scripts/*-test.js`, inclòs el `require.resolve` de `simple-mode-test.js`; verificar amb `grep -rnE "server/(spotify|lyrics|lrclib|playback)[a-z-]*'|require\('\.\.?/(spotify|lyrics|lrclib|playback)[a-z-]*'\)" server scripts api server.js` que no queda cap camí antic.
- [x] 3.4 Executar `npm run test:all` i verificar que el resultat és idèntic a la línia base (tasca 1.1).

## 4. Desplegament

- [x] 4.1 Revisar `vercel.json`, `api/index.js`, `Dockerfile` i `.dockerignore` per camins afectats; verificar amb `npm run deploy:check` i `npm run test:vercel-health`.
- [ ] 4.2 Construir la imatge (`docker build .`) i comprovar que arrenca i respon a `/api/health`; verificar el `HEALTHCHECK` com a `healthy`.
- [ ] 4.3 Fer un desplegament de previsualització a Vercel (`vercel`, sense `--prod`) i verificar que `/api/health` i `/api/mode` responen 200.

## 5. Documentació

- [x] 5.1 Actualitzar l'arbre «Estructura del codi» de `docs/tecnic.md`, les referències a `lrclib-client.js` i `spotify.js` i el paràgraf de «Afegir un joc nou»; verificar amb `grep -n "server/spotify\.js\|server/lyrics\.js\|lrclib-client" docs README.md` que només hi ha camins nous.
- [x] 5.2 Afegir a `README.md` una nota breu sobre `tools/catalog-prep/` i `scripts/fixtures/`; verificar que els camins esmentats existeixen.

## Workflow follow-up

- Aplicar sense PR oberts que toquin `server/` o `scripts/`.
- Arxivar el canvi un cop verificat el desplegament de Vercel.
