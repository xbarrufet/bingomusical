# Tasks

## 1. Backend: entrada amb la partida en curs

- [x] 1.1 A `server/routes/games.js` (`join`), eliminar el 409 de “La partida ja ha començat” i crear el jugador nou quan la partida és `playing`; verificar amb un test que un nom nou rep cartró amb les cançons extretes marcades
- [x] 1.2 Generar el cartró d’un jugador existent sense cartró en entrar per nom amb la partida `playing`; verificar amb un test
- [x] 1.3 En recuperar un cartró existent, marcar les caselles de cançons extretes conservant les marques manuals; verificar amb un test que ambdues queden marcades
- [x] 1.4 Retornar 409 explícit de partida plena (40 jugadors) per a noms nous; verificar amb un test
- [x] 1.5 Afegir els escenaris a `scripts/late-join-test.js` (`npm run test:late-join`) i verificar-lo juntament amb `npm run test:smoke`

## 2. Frontend Player

- [x] 2.1 Comprovar a `public/app.js` que el formulari d’entrada mostra el cartró directament amb la partida en curs i guarda id i token; verificat per revisió de codi (el formulari envia només el nom i renderitza el cartró si el `join` en retorna un); la prova al navegador queda pendent
- [x] 2.2 Actualitzar `README.md` (flux implementat) descrivint l’entrada tardana i verificar que el text coincideix amb el comportament

## 3. Integració

- [x] 3.1 Executar `openspec validate permetre-entrada-partida-iniciada --strict` i la prova manual completa: iniciar partida, extreure cançons, entrar amb nom nou i amb nom existent
