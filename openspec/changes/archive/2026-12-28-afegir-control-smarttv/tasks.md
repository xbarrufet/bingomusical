# Tasks

## 1. Persistència de sessions de TV

- [ ] 1.1 Afegir la migració `supabase/migrations/2026122800xx_tv_sessions.sql` amb la taula `tv_sessions` (`id`, `pair_code`, `secret_hash`, `game_id` nullable, `created_at`, `expires_at`) i un índex únic sobre `pair_code`; verificar que s'aplica sobre les migracions existents sense errors
- [x] 1.2 Afegir al repositori les funcions de sessió de TV (crear, buscar per id i secret, buscar per codi, vincular a una partida, esborrar) amb el patró dual Supabase / memòria, i la neteja mandrosa de sessions caducades o de partides `finished`; verificar-ho amb un test unitari que passi en els dos modes
- [x] 1.3 Generar el codi de vinculació (6 caràcters, alfabet sense `0 O 1 I L`, únic entre sessions vigents, vigència de 10 minuts) i el secret de 32 bytes guardat només com a hash SHA-256; verificar amb un test que el codi respecta l'alfabet i que el secret mai es persisteix en clar

## 2. API de TV i autorització

- [x] 2.1 Crear `server/routes/tv.js` amb `POST /api/tv/sessions` i `GET /api/tv/sessions/:id` (capçalera `X-TV-Secret`, estats `pending`, `paired`, `expired`, i `expired` quan la partida és `finished`) i registrar-la a `server/api.js`; verificar amb un test d'integració del cicle complet de crear, sondejar i caducar
- [x] 2.2 Afegir `POST /api/games/:id/tv/pair` a `server/routes/games.js`, protegit amb `requireOrganizer(req, res, game)`, que vincula un codi vigent i rebutja codi invàlid, caducat, ja vinculat o el codi de sala; verificar els escenaris de la spec `smarttv-control` (inclosos 403 per a un altre organitzador i el cas Descobriment)
- [x] 2.3 A `server/routes/games.js`, acceptar `X-TV-Secret` per a `pause`, `resume`, `reveal` i `draw` d'una partida vinculada, amb l'organitzador efectiu `{ id: game.hostId, viaTv: true }`, i respondre 403 per a qualsevol altra acció o una altra partida; verificar amb tests que cobreixin acció permesa, acció no permesa, partida diferent i partida tancada
- [x] 2.4 Afegir `/smarttv` a les rutes shell de `server/http.js`; verificar que `GET /smarttv` retorna `index.html` i que `/?screen=<id>` continua responent igual
- [x] 2.5 Crear `scripts/smarttv-test.js` amb tots els escenaris de les specs `smarttv-control` i `game-lifecycle`, i registrar-lo a `scripts/run-tests.js` per als modes `simple` i `supabase`; verificar amb `node scripts/run-tests.js all`

## 3. Entrada `/smarttv` al front

- [x] 3.1 A `public/app.js`, reconèixer `pathname === '/smarttv'` com a entrada pròpia (sense barra superior ni PWA) i pintar la pantalla de codi amb el sondeig de la sessió; verificar manualment que mostra un codi i en demana un de nou en caducar
- [x] 3.2 Guardar `{ sessionId, secret }` a `localStorage` de la TV i, en carregar, restaurar la vinculació (`paired` obre la vista, `expired` esborra l'estat i crea una sessió nova); verificar que recarregar a mitja partida no demana un codi nou i que tancar la partida torna al codi
- [x] 3.3 Fer que `screenView` accepti l'opció `tvSecret` i hi afegeixi la barra de controls (Pausa/Reprèn, Revela, Nova cançó) amb `<button>`, focus molt visible a `public/styles.css`, gestor de tecles propi (fletxes esquerra i dreta, Enter), botons desactivats mentre hi ha una petició en curs, i amagament automàtic amb reaparició en qualsevol tecla; verificar que sense `tvSecret` la vista és idèntica a l'actual
- [x] 3.4 Provar la vista amb controls en un navegador amb el teclat com a comandament i en una Smart TV real si n'hi ha una disponible; verificar que el focus és llegible i que la barra no tapa la lletra

## 4. Vinculació al panell d'administració

- [x] 4.1 Afegir "Vincular TV" al costat d'"Obre pantalla" als panells d'administració (PC i mòbil, també Descobriment) amb un camp per al codi, el resultat i els missatges d'error; verificar manualment els dos entorns i el cas de codi invàlid
- [ ] 4.2 Verificar el flux complet de punta a punta (obrir `/smarttv`, vincular, controlar des de la TV, observar l'estat a l'admin, tancar la partida i veure el codi nou) en mode simple i en mode supabase

## 5. Documentació

- [x] 5.1 Documentar a `README.md` el flux de `/smarttv`, el límit de permisos del token i com vincular-hi una TV; verificar que els passos escrits funcionen tal com surten

## 6. Ajustos posteriors

- [x] 6.1 Afegir l'ajust de la sincronització de la lletra (`lyrics/offset`) als permisos del token de TV i a la barra de controls, i a la pantalla pública amb sessió d'organitzador; verificat amb `scripts/smarttv-test.js` i amb un Chrome real (OK a «+ 0,5 s» deixa el servidor a 500 ms)
- [x] 6.2 Fer que la llista de Descobriment de la TV mostri totes les cançons (90 de 90 en un Chrome real) i eliminar les cel·les de descobertes sota el QR quan la llista és visible
- [x] 6.3 Afegir a la pantalla d'inici del PC el QR i la URL de l'admin mòbil i dels jugadors, i la URL de la Smart TV; verificat en un Chrome real a PC i a `/admin/mobile`
- [x] 6.4 Amagar els controls de sincronització quan la lletra de la cançó només és text pla, i mostrar aquest text sencer en columnes ajustades a l'espai; verificat en un Chrome real a 1080p i 720p amb una lletra de 14 estrofes (hi cap sencera) i amb una lletra amb temps (els controls hi són)

## Workflow follow-up

- Arxivar el canvi un cop revisat i provat en una TV real.
