## 1. Nucli, arrencada i mode

- [x] 1.1 Crear `public/js/core/` (`env.js`, `api.js` amb `setAuthTokenProvider`, `dom.js`, `format.js` pur, `pwa.js`) movent-hi el codi d'`app.js` tal com és; `format.js` sense accés a `document`/`window`.
- [x] 1.2 Convertir `modes/{simple,supabase}.js` a `public/js/modes/` amb imports del nucli i registre del proveïdor de token; actualitzar `server/http.js` i `vercel.json` (`includeFiles`) a la nova ruta; verificar que `/admin-home.js` respon als dos modes (`mode-test`).
- [x] 1.3 Crear `public/js/main.js` (arrencada i enrutament) i fer que `index.html` carregui només `<script type="module" src="/js/main.js">`; les vistes viuen temporalment a `public/js/legacy-views.js` (mòdul amb `export`); verificar que `npm test` passa i que l'app arrenca.
- [x] 1.4 Configurar ESLint amb `sourceType: 'module'` per a `public/js/**` i actualitzar `admin-sw.js`/`player-sw.js` (llista d'assets i cache `v9`); afegir un test que comprovi que cada asset dels SW existeix; verificar `npm test` i `lint`.

## 2. Domini jugador i karaoke

- [ ] 2.1 Moure a `public/js/player/` `mobileView`, `renderCard`, `renderWaiting`, `renderHitsterPlayer`, `scanRoomQr`/`roomFromQr`, `songListView` i `createSongPanel`; verificar `hitster-music-test`, `late-join` i lint.
- [ ] 2.2 Moure `karaoke.js`, `device-selector.js` i `lyrics-prefetch.js` a `public/js/` com a mòduls (`lyrics-prefetch` amb `export`, `public/js/package.json` `type: module`) i adaptar `lyrics-prefetch-test` i `lrclib-integration-test` (`import()`); verificar `npm test`.

## 3. Domini pantalla i Smart TV

- [ ] 3.1 Moure a `public/js/screen/` `screenView`, `hitsterScreenView`, `smartTvView`, `pairTvDialog`, `launchLinkedTv` i `mountTvControls`; adaptar `hitster-screen-test` perquè llegeixi els mòduls nous; verificar `npm test`.

## 4. Domini admin

- [ ] 4.1 Moure a `public/js/admin/` `settingsView`, `settingsMusicView`, `wizardView`, `hostView`, `hitsterAdminView` i `homeLinksHtml`; eliminar `legacyHostView` i qualsevol funció que quedi sense ús; verificar `npm test`, `wizard-config-test` i lint.
- [ ] 4.2 Esborrar `legacy-views.js` i `app.js`; verificar amb `grep -rn "legacy-views\|/app.js" public scripts server` que no hi queden referències.

## 5. Documentació i verificació

- [ ] 5.1 Actualitzar `docs/tecnic.md` (estructura del frontend, referències a `app.js`, línia base d'ESLint i el nombre de tests) i, si es redueix, la línia base de `warn`; verificar que els camins esmentats existeixen.
- [ ] 5.2 Executar `npm test`, `npm run lint` (0 errors, 0 `no-undef` al frontend) i `npm run format:check`.
- [ ] 5.3 Prova manual a navegador de totes les vistes: inici, wizard, partida Bingo, Descobriment, Hitster BSO/musical/Custom, Karaoke, pantalla `?screen=`, `/smarttv` (+ «Llençar SmartTV»), player i admin mòbil, i alta/baixa de la PWA (SW actualitzat).
- [ ] 5.4 Pujar una branca i verificar els 4 jobs de CI i la Preview de Vercel (`/api/health`, `/api/mode`, `/admin-home.js` i una càrrega completa de la SPA).

## Workflow follow-up

- Un commit local per grup (1 a 4); pujar la branca només amb aprovació i arxivar el change quan la Preview sigui verda.
