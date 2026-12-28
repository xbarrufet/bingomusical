# Tasks

## 1. Shell i estat de la portada

- [x] 1.1 Actualitzar la shell de `public/index.html` perquè la top bar pugui mostrar marca, usuari i estat de Spotify sense alterar les rutes de jugador, pantalla i administrador; verificar que el document continua carregant `/styles.css` i `/app.js`.
- [x] 1.2 Refactoritzar `home()` a `public/app.js` per consultar `/api/auth/me` i `/api/spotify/status`, calcular els tres estats de portada i renderitzar el logo central amb l’acció exacta corresponent; verificar amb inspecció dels tres branques de text `Login`, `Nova Partida` i `Reconnecta a Spotify`.
- [x] 1.3 Reutilitzar els fluxos existents de login, Google, `connectSpotify('/')` i creació de partida darrere de les accions contextuals, inclosa la revelació del formulari secundari quan calgui; verificar que no es dupliquen handlers ni es trenquen els selectors del flux de creació.

## 2. Disseny visual responsive

- [x] 2.1 Afegir els estils de la portada amb `/imgs/bingo_background.jpeg`, overlay de contrast, logo gran, logo petit i top bar contextual; verificar visualment la llegibilitat sobre el fons i l’estat verd/gris del botó de Spotify.
- [x] 2.2 Afegir els estats d’usuari, botons i ajustos responsive per a amplades mòbils, incloent-hi noms llargs i absència de desbordament horitzontal; verificar-ho en una viewport d’escriptori i una de mòbil.
- [x] 2.3 Mantenir separats els estils i el renderitzat de `hostView`, `screenView`, `mobileView` i `renderCard`; verificar que les seves rutes encara produeixen les vistes actuals després del canvi de la home.

## 3. Verificació integrada

- [x] 3.1 Executar `node --check public/app.js` i `node --check server.js` i corregir qualsevol error de sintaxi; verificar que ambdues ordres finalitzen correctament.
- [x] 3.2 Executar la comprovació smoke disponible i provar la portada amb els estats no autenticat, autenticat sense Spotify i autenticat amb Spotify; verificar l’acció, el color i la navegació esperats en cada cas.
