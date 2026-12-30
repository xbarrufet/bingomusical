## 1. Frontend

- [x] 1.1 A `public/app.js`, eliminar `openTvScreen`, les variables `tvWindow` i les redireccions condicionals del `wizard-create` (Bingo i Descobriment) i de `startKaraoke` (`public/karaoke.js`); verificar amb `grep -rn "tvWindow\|openTvScreen" public` que no en queda cap ús.
- [x] 1.2 Crear l'helper `launchLinkedTv(id)` a `public/app.js`: `window.open('/smarttv?autopair=1')` dins del clic, escolta de `message` (comprova `origin` i `source`) i crida a `/api/games/<id>/tv/pair` amb el codi; mostrar el resultat o l'error al panell.
- [x] 1.3 Substituir els botons `#open-screen` («Obrir pantalla») per «Llençar SmartTV» (`#launch-tv`, només `isAdminPc`) a les vistes d'administració (`app.js`: wizard pas 3, Bingo/Descobriment, Hitster, vista antiga; `karaoke.js`) i substituir els seus `addEventListener`; verificar amb `grep -rn "open-screen\|Obrir pantalla" public`.
- [x] 1.4 A `smartTvView`, mode `autopair`: usar `sessionStorage` per a `bingo-tv-session` i, un cop mostrat el codi, enviar `{ type: 'tv-pair-code', code }` a `window.opener` (només a `location.origin`); sense opener, comportar-se com una TV normal.
- [x] 1.5 Eliminar `screenUrl` i `isAdminPc` si queden sense ús; verificar amb `npm run lint` (sense nous *warnings*).

## 2. Documentació

- [x] 2.1 Actualitzar `docs/funcional.md` (taula d'entrades i secció de Karaoke): ja no s'obre cap finestra en crear la partida; «Llençar SmartTV» obre una pestanya vinculada i «Vincular TV» continua per a TV reals.
- [x] 2.2 Actualitzar `docs/tecnic.md` amb el mecanisme d'autovinculació (`autopair`, `postMessage`, `sessionStorage`); verificar amb `grep -n "Obrir pantalla\|emergent" docs`.

## 3. Verificació

- [x] 3.1 Executar `npm test` (inclòs `smarttv-test`), `npm run lint` (0 errors, ≤ línia base) i `npm run format:check`.
- [ ] 3.2 Prova manual al navegador: crear una partida no obre cap finestra; «Llençar SmartTV» obre una pestanya que es vincula sola i mostra la partida; una pestanya `/smarttv?autopair=1` oberta sense opener mostra el codi i es vincula amb «Vincular TV»; una vinculació prèvia a `localStorage` no es modifica.

## Workflow follow-up

- Fer un únic commit local; pujar la branca només amb aprovació i arxivar el change un cop la PR sigui verda.
