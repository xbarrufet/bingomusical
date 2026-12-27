# Tasks

## 1. Entrades Admin i Player

- [x] 1.1 Afegir la resolució de rol per ruta i les rutes internes de cada experiència, mantenint compatibilitat temporal amb les query params actuals; verificar-ho obrint `/admin` i `/player` i comprovant que no es renderitza el rol equivocat.
- [x] 1.4 Afegir el mode d’Admin (`pc` per `/admin` i `/`, `mobile` per `/admin/mobile`) a la resolució de ruta; verificar que `/admin/mobile` serveix la shell i que cada ruta activa el mode correcte.
- [x] 1.2 Separar la shell inicial i la navegació d’Admin i Player; verificar que Admin mostra login/Spotify i Player mostra només el flux de jugador, sense exposar controls d’organitzador.
- [x] 1.3 Adaptar la protecció de sessió perquè el token d’organitzador només s’utilitzi al flux Admin i el token de participant es mantingui separat; verificar intents d’accés no autenticats i crides de Player amb una sala vàlida.

## 2. Flux Admin de sala i partida

- [x] 2.1 Fer que la creació de lobby a `/admin/mobile` mostri el codi de sala i els participants connectats sense obrir cap finestra TV ni mostrar QR ni botó de pantalla; verificar visualment la creació de sala a `/admin/mobile`.
- [x] 2.4 Fer que la creació de lobby a `/admin` obri la pantalla TV i mantingui sempre visible el botó “Obrir pantalla”; verificar-ho amb el pop-up permès i bloquejat.
- [x] 2.5 Generar el QR de la pantalla TV al client apuntant a `/player?room=<codi>` (origen públic, o IP local en `localhost`) sense `api.qrserver.com`; verificar que la pantalla no fa cap petició a tercers i que el QR obre Player amb el codi omplert.
- [x] 2.2 Adaptar la vista de preparació i control Admin al nou hostname mantenint selecció de playlist, inici, pausa, represa, revelació, extracció i historial; verificar cada control amb una partida de prova.
- [x] 2.3 Mantenir el flux OAuth de Google i Spotify vinculat a l’origen Admin i documentar les redirect URIs necessàries; verificar login i callback des de l’URL Admin sense iniciar OAuth des de Player.

## 3. Flux Player amb codi de sala

- [x] 3.1 Crear la portada Player amb camps de nom i codi de sala i errors recuperables per sala inexistent o dades invàlides; verificar que el formulari no té desbordament horitzontal en viewport mòbil.
- [x] 3.5 Fer que `/player?room=<codi>` ompli el codi al formulari i que un codi inexistent mostri un error recuperable; verificar que obrir el QR amb la càmera del mòbil i escriure el codi donen el mateix estat.
- [x] 3.6 Afegir a Player un botó per escanejar el QR amb la càmera (`getUserMedia` + llibreria JS compatible amb iOS Safari, servida des de `public/` i carregada només en obrir l’escàner), acceptant només URLs del mateix origen amb `?room=`; verificar a iOS Safari i Android, amb permís denegat i amb un QR aliè. Verificat a iPhone/Safari sobre HTTPS (QR vàlid, QR aliè i permís denegat); Android pendent.
- [x] 3.2 Connectar el formulari Player al registre existent de participant i mostrar la pantalla d’espera amb el nom i la sala; verificar que el jugador apareix a la llista Admin abans de començar.
- [x] 3.3 Conservar la transició d’espera a cartró, la reconexió amb `joinToken`, el heartbeat i el marcatge de cel·les; verificar una partida completa amb un jugador que recarrega la pàgina i marca/desmarca cançons.
- [x] 3.4 Verificar el límit de registre després de l’inici i els noms duplicats; comprovar que el servidor rebutja aquests casos i que Player mostra un missatge accionable.

## 4. Instal·lació PWA i desplegament

- [x] 4.1 Deixar dos manifests, `/admin/mobile` i `/player`, amb nom, icones, colors i `start_url` propis (l’`admin.webmanifest` actual passa de `/admin` a `/admin/mobile`) i no referenciar cap manifest a `/admin`; verificar que cada manifest es carrega des de la seva ruta i que `/admin` no ofereix instal·lació.
- [x] 4.2 Ajustar els service workers (`admin-sw.js`, `player-sw.js`) a les rutes `/admin/mobile` i `/player`, amb cache només d’assets estàtics i xarxa obligatòria per a `/api/*`; verificar que una nova partida, un heartbeat i una cançó extreta no es serveixen des d’una resposta cachejada.
- [x] 4.3 Confirmar l’URL `.vercel.app` del projecte, conservar el rewrite compartit de l’API i configurar la redirect URI d’Admin; verificar `/api/health`, les rutes de shell i OAuth després del desplegament.
- [x] 4.4 Actualitzar el README i la documentació de desplegament amb les tres URLs, el flux nom + codi, l’entrada amb QR i el requisit d’HTTPS per a la càmera; verificar que les instruccions permeten iniciar una partida amb TV i QR a `/admin` i una altra sense TV a `/admin/mobile`.

## 5. Verificació integrada

- [x] 5.1 Executar `node --check public/app.js`, `node --check server.js` i les comprovacions existents (`npm run test:smoke`, `npm run test:auth`, `npm run test:persistence`); verificar que no hi ha regressions de sintaxi, autenticació ni persistència.
- [x] 5.2 Fer una prova multi-dispositiu Admin (`/admin` amb TV i `/admin/mobile`) + Player cobrint login, creació de sala, registre de dos jugadors (un per codi, un per QR), inici, actualització de cartrons, marcatge, pausa, revelació i extracció; verificar els estats visibles en ambdós clients.
- [x] 5.3 Validar instal·lació, recàrrega i pèrdua temporal de xarxa de les dues PWA; verificar que la UI conserva l’última vista usable però no presenta dades dinàmiques antigues com si estiguessin sincronitzades.

## Workflow follow-up

- Revisar els artefactes i concretar els noms finals dels dominis abans d’aplicar el canvi.
- Aplicar el canvi amb `$openspec-apply-change` quan la proposta sigui acceptada.
- Arxivar el canvi OpenSpec després de completar la implementació i la validació.
