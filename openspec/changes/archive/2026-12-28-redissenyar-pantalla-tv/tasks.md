# Tasks

## 1. Estructura de la pantalla

- [x] 1.1 Reorganitzar la plantilla de `screenView` a `public/app.js`: columna esquerra (casella + lletra) i columna dreta (QR + jugadors a sota)
- [x] 1.2 Adaptar el render de la casella: estat "Endevina-la!" i estat revelat amb `img` + bloc de text (títol, cantant, any)

## 2. Estils

- [x] 2.1 A `public/styles.css`, fer la graella de la TV a alçada de pantalla i l'esquerra en files 25% / 75%
- [x] 2.2 Estilar la casella: imatge a tota l'alçada, text apilat amb títol en font més gran, cas sense imatge i títol llarg
- [x] 2.3 Estilar la columna dreta: QR i llista de jugadors amb scroll intern
- [x] 2.4 Estilar la franja de lletra (75%): font gran, sense desbordar, franja reservada quan no hi ha lletra
- [x] 2.5 Ajustar el mòbil (<760px) perquè les franges s'apilin

## 3. Verificació

- [ ] 3.1 Comprovar visualment a 1920×1080 i 1440×900: abans de revelar, revelada, sense imatge, títol llarg, molts jugadors, lletra sincronitzada, text pla i sense lletra
- [x] 3.2 Executar els scripts de prova existents (`scripts/smoke-test.js`, `scripts/lyrics-test.js`) i confirmar que passen
