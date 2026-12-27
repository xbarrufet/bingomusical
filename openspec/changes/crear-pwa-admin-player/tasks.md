# Tasks

## 1. Entrades Admin i Player

- [x] 1.1 Afegir la resolució de rol per ruta i les rutes internes de cada experiència, mantenint compatibilitat temporal amb les query params actuals; verificar-ho obrint `/admin` i `/player` i comprovant que no es renderitza el rol equivocat.
- [x] 1.2 Separar la shell inicial i la navegació d’Admin i Player; verificar que Admin mostra login/Spotify i Player mostra només el flux de jugador, sense exposar controls d’organitzador.
- [x] 1.3 Adaptar la protecció de sessió perquè el token d’organitzador només s’utilitzi al flux Admin i el token de participant es mantingui separat; verificar intents d’accés no autenticats i crides de Player amb una sala vàlida.

## 2. Flux Admin de sala i partida

- [x] 2.1 Fer que la creació de lobby mostri el codi de sala i els participants connectats sense obrir automàticament cap finestra TV ni generar QR; verificar visualment la creació de sala des de PC i mòbil.
- [x] 2.2 Adaptar la vista de preparació i control Admin al nou hostname mantenint selecció de playlist, inici, pausa, represa, revelació, extracció i historial; verificar cada control amb una partida de prova.
- [x] 2.3 Mantenir el flux OAuth de Google i Spotify vinculat a l’origen Admin i documentar les redirect URIs necessàries; verificar login i callback des de l’URL Admin sense iniciar OAuth des de Player.

## 3. Flux Player amb codi de sala

- [x] 3.1 Crear la portada Player amb camps de nom i codi de sala i errors recuperables per sala inexistent o dades invàlides; verificar que el formulari no té desbordament horitzontal en viewport mòbil.
- [x] 3.2 Connectar el formulari Player al registre existent de participant i mostrar la pantalla d’espera amb el nom i la sala; verificar que el jugador apareix a la llista Admin abans de començar.
- [x] 3.3 Conservar la transició d’espera a cartró, la reconexió amb `joinToken`, el heartbeat i el marcatge de cel·les; verificar una partida completa amb un jugador que recarrega la pàgina i marca/desmarca cançons.
- [x] 3.4 Verificar el límit de registre després de l’inici i els noms duplicats; comprovar que el servidor rebutja aquests casos i que Player mostra un missatge accionable.

## 4. Instal·lació PWA i desplegament

- [x] 4.1 Afegir manifests independents per Admin i Player amb nom, icones, colors i `start_url` propis; verificar que cada manifest es carrega des de `/admin` i `/player` i que el navegador ofereix instal·lació.
- [x] 4.2 Afegir service workers independents per ruta amb cache només d’assets estàtics i xarxa obligatòria per a `/api/*`; verificar que una nova partida, un heartbeat i una cançó extreta no es serveixen des d’una resposta cachejada.
- [ ] 4.3 Confirmar l’URL `.vercel.app` del projecte, conservar el rewrite compartit de l’API i configurar la redirect URI d’Admin; verificar `/api/health`, les rutes de shell i OAuth després del desplegament.
- [x] 4.4 Actualitzar la documentació d’arrencada i desplegament amb les dues URLs i el flux nom + codi; verificar que les instruccions permeten iniciar una partida real sense QR ni pantalla TV.

## 5. Verificació integrada

- [x] 5.1 Executar `node --check public/app.js`, `node --check server.js` i les comprovacions existents (`npm run test:smoke`, `npm run test:auth`, `npm run test:persistence`); verificar que no hi ha regressions de sintaxi, autenticació ni persistència.
- [ ] 5.2 Fer una prova multi-dispositiu Admin + Player cobrint login, creació de sala, registre de dos jugadors, inici, actualització de cartrons, marcatge, pausa, revelació i extracció; verificar els estats visibles en ambdós clients.
- [ ] 5.3 Validar instal·lació, recàrrega i pèrdua temporal de xarxa de les dues PWA; verificar que la UI conserva l’última vista usable però no presenta dades dinàmiques antigues com si estiguessin sincronitzades.

## Workflow follow-up

- Revisar els artefactes i concretar els noms finals dels dos dominis abans d’aplicar el canvi.
- Aplicar el canvi amb `$openspec-apply-change` quan la proposta sigui acceptada.
- Arxivar el canvi OpenSpec després de completar la implementació i la validació.
