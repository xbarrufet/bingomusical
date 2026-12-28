## 1. Servidor

- [x] 1.1 A `server/services/game-service.js`, fer que `GET /api/games/:id/songs` serveixi qualsevol partida amb `playlistDisplay.show` cert (no només Descobriment), mantenint `onlyDiscovered` i la projecció `{ number, title, artist }`
- [x] 1.2 Assegurar que la partida de bingo accepta i desa `playlistDisplay` a la creació (default `show: false`) i que la vista de player l'exposa
- [x] 1.3 Tests de l'endpoint per a bingo (show cert/fals, onlyDiscovered)

## 2. Wizard

- [x] 2.1 A `public/app.js`, mostrar les caselles «Mostrar playlist» / «només descobertes» també per a bingo, amb `show` desmarcat per defecte

## 3. Llista reutilitzable

- [x] 3.1 Extreure de `songListView` una funció render+polling sobre un element, usada per la vista autònoma i pel panell

## 4. Botó cartró ↔ llista

- [x] 4.1 A `renderCard`, si `playlistDisplay.show`, muntar la llista com a capa `fixed` sobre el cartró
- [x] 4.2 Botó petit a dalt a la dreta del cartró per veure la llista, i botó equivalent a la llista per tornar-hi (sense botó)
- [x] 4.3 Polling de la llista només mentre el panell és visible; netejar timers en canviar de vista
- [x] 4.4 Estils de la capa i dels botons a `public/styles.css`, i anul·lar el `padding`/`max-width` d'`#app` al cartró

## 5. Escaneig del QR de Descobriment

- [x] 5.1 Al callback de `scanRoomQr` (`mobileView`), consultar la partida i, si és `discovery`, obrir `songListView` sense botó; si no, omplir el codi

## 6. Verificació

- [x] 6.1 Mòbil: bingo amb llista activada (botó cartró ↔ llista, marques intactes) i desactivada (sense botó)
- [x] 6.2 Mòbil: escanejar QR de Descobriment des de `/player` (llista sola, sense error) i QR d'unió de bingo (com abans)
- [x] 6.3 Treure el text d'ajuda sota el cartró, que desplaçava la graella en entrar
