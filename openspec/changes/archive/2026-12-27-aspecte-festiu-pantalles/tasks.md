## 1. Fons de marca

- [x] 1.1 Definir `--brand-bg` i la regla compartida de fons per `.setup-page`, `.admin-page`, `.mobile-page`, `.screen-page` i `.card-page` a `public/styles.css`, reutilitzant la capa fosca de la pantalla d'inici
- [x] 1.2 Substituir els fons de degradats de `body:has(.screen-page)` i `body:has(.card-page)` per la imatge de marca
- [x] 1.3 Usar `::before` fix (no `background-attachment: fixed`) en pantalles estretes per evitar errors a iOS

## 2. Estil festiu

- [x] 2.1 Panells translúcids amb vora subtil, cantonades arrodonides i accent llima a control, jugador i TV
- [x] 2.2 TV: text i QR amb mida i contrast reforçats sobre la capa fosca
- [x] 2.3 Jugador: entrada i espera amb l'estil festiu; cartró amb caselles opaques i detalls festius només a vora, ombra i capçalera
- [x] 2.4 Revisar sobreescriptures (`!important`, regles duplicades) que trenquin el nou fons

## 3. Disponibilitat sense connexió

- [x] 3.1 Afegir `/imgs/bingo_background.jpeg` al precache de `public/admin-sw.js` i `public/player-sw.js` i pujar la versió de la cache

## 4. Verificació

- [x] 4.1 Revisar al navegador control (preparació i partida), jugador (entrada, espera i cartró) i TV, a PC i a mòbil
- [x] 4.2 Comprovar contrast del text sobre la imatge i que el cartró es llegeix amb claredat
