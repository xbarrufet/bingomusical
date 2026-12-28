# Tasks

## 1. Selector de mode

- [x] 1.1 Crear `server/mode.js` (resol `BINGO_MODE` amb el valor per defecte segons `SUPABASE_URL`, valida i exporta `mode`, `isSimple`, `isSupabase`) i afegir `GET /api/mode` a `server/api.js`; verificar amb un test `scripts/mode-test.js` que cobreix mode explícit, defecte amb i sense `SUPABASE_URL`, valor invàlid (l'arrencada falla amb els valors permesos) i la resposta de `/api/mode`, i amb `npm run -s test:mode` en verd.
- [x] 1.2 Fer que els tests existents que mocken Supabase (`persistence`, `auth`, `spotify-credentials`, `spotify-secrets`, `spotify-playback`) s'executin amb `BINGO_MODE=supabase` explícit; verificar que els scripts `npm run test:*` actuals continuen en verd.

## 2. Costures del servidor en dos modes

- [x] 2.1 Passar `server/auth/organizer-auth.js` a selector, moure la implementació actual a `server/auth/supabase-auth.js` i crear `server/auth/simple-auth.js` (organitzador únic `organizer`, `requireOrganizer` sense 401); verificar que `npm run test:auth` continua en verd en mode supabase i que un test nou comprova que en mode simple es pot crear i controlar una partida sense cap capçalera.
- [x] 2.2 Fer que `server/db/supabase.js` no creï el client ni faci `require` de `@supabase/supabase-js` en mode simple; verificar amb un test que, amb `BINGO_MODE=simple`, `supabaseConfigured` és fals i que el servidor arrenca simulant que el paquet no és instal·lat.
- [x] 2.3 Passar `server/spotify-credentials.js` a selector, moure la implementació actual a `spotify-credentials-supabase.js` i crear `spotify-credentials-simple.js` (credencials d'entorn, token a fitxer `SPOTIFY_TOKEN_FILE` amb permís `0600` i escriptura atòmica, `SPOTIFY_REFRESH_TOKEN` alternatiu, state en memòria de caducitat 10 min i un sol ús); verificar amb `scripts/simple-mode-test.js`: estat configurat i sense configurar, que el secret no apareix a cap resposta, que el token sobreviu a recarregar el mòdul, `SPOTIFY_REFRESH_TOKEN`, el permís del fitxer i que un `state` desconegut o reutilitzat respon 400.
- [x] 2.4 Registrar a `server/api.js` les rutes `auth` i `spotify-credentials` només en mode supabase; verificar amb el test del mode simple que `PUT/DELETE /api/spotify/credentials` i `GET /api/auth/config` responen 404 i que en mode supabase continuen responent com abans.

## 3. Persistència en memòria al mode simple

- [x] 3.1 Verificar i cobrir amb test al mode simple que partides, jugadors, marques i cache de lletres viuen només en memòria: reiniciar el procés fa desaparèixer la partida, tancar-la l'elimina del llistat de partides obertes i dues peticions de la mateixa lletra consulten LRCLIB un sol cop (amb la simulació existent de `lyrics-test.js`); verificar amb `npm run -s test:simple`.
- [x] 3.2 Afegir `npm run test:simple` que executa `smoke`, `wizard`, `finished`, `late-join` i `lyrics` amb `BINGO_MODE=simple` i el test propi del mode simple, i `npm run test:all` que executa els dos modes; verificar que ambdós acaben en verd.

## 4. Frontend per mode

- [ ] 4.1 Moure `public/admin-home.js` a `public/modes/supabase.js`, carregant supabase-js de forma mandrosa amb `loadScript`, treure el `<script>` de supabase-js d'`index.html` i fer que `server/http.js` serveixi `/admin-home.js` des del fitxer del mode actiu; verificar que en mode supabase la home, el login i el formulari de credencials funcionen com abans (comprovació al navegador) i que `curl /admin-home.js` retorna el fitxer del mode.
- [ ] 4.2 Crear `public/modes/simple.js` amb `home`, `ensureAdminReady`, `adminAuthToken` i `restoreOAuthSession` per al mode simple (cap login ni credencials; «Connecta Spotify» / «Nova Partida»; variables que falten; partides obertes); verificar al navegador els tres estats (sense configurar, configurat sense connectar, connectat), que no es descarrega supabase-js i que es pot crear una partida de punta a punta.

## 5. Desplegament i documentació

- [x] 5.1 Passar `@supabase/supabase-js` a `optionalDependencies`, afegir `data/` a `.gitignore` i crear `.env.example` amb les variables dels dos modes comentades; verificar que `npm ci --omit=optional` instal·la sense el paquet i que el servidor arrenca en mode simple.
- [ ] 5.2 Crear `Dockerfile` (Node LTS, usuari no root, volum `data/`, `HEALTHCHECK` a `/api/health`, `npm ci --omit=optional`) i `.dockerignore`; verificar que `docker build` acaba i que el contenidor respon a `/api/health` amb les variables de `.env.example`.
- [x] 5.3 Reescriure el README amb la guia de self-hosting del mode simple (crear l'app de Spotify, variables, Redirect URI, arrencar amb Node o Docker, connectar Spotify, avisos de seguretat i de reinici) i la secció del mode supabase; actualitzar `docs/tecnic.md` (selector de mode i taula de costures per mode) i `docs/funcional.md`; verificar que les ordres del README s'executen tal com estan escrites.

## 6. Comprovació final

- [x] 6.1 Executar `npm run test:all` i comprovar que el mode supabase dóna els mateixos resultats que la línia base de `preparar-separacio-nucli`; verificar que no hi ha cap referència a Supabase als fitxers carregats en mode simple (`grep` dels `require` del mode simple).

## Workflow follow-up

- Revisar i fer merge a `main`.
- Abans de fer públic el repo: executar `filter-repo` per treure les fotos de l'historial i revisar `openspec/` i `docs/`.
- Arxivar el change.
