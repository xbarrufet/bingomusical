# Design

## Context
Només la pantalla d'inici usa la imatge: `body:has(.home-page)` aplica `bingo_background.jpeg` amb una capa `::before` en degradat. `screen-page` i `card-page` tenen un fons de degradats violeta/coral; control (`admin-page`, `setup-page`) i la entrada de jugador (`mobile-page`) hereten el fons genèric del `body`. No hi ha cap spec visual actual.

## Decisions
- **Mecanisme únic**: variable CSS `--brand-bg` i una regla compartida `body:has(.home-page, .setup-page, .admin-page, .mobile-page, .screen-page, .card-page)` que fixa imatge, `cover` i `fixed`, i una capa `::before` fosca amb el degradat de la pantalla d'inici. Es reusa el patró existent, sense canviar l'estructura.
- **Capa de contrast per pantalla**: control i jugador, ~.7 d'opacitat; TV més densa a la zona del text i amb text gran per llegir-se des de lluny.
- **Panells**: `.panel` a les pantalles afectades passa a fons `rgba(18,17,25,.78)` amb `backdrop-filter: blur`, vora clara subtil i accent llima als títols (`.eyebrow` ja ho fa).
- **Cartró**: `.card-sheet` ocupa tota la pantalla, de manera que el fons només es veu en marges o pantalles d'espera. Es manté el fons opac de les caselles. L'efecte festiu del cartró queda a vora, ombra i capçalera.
- **Mòbil**: `background-attachment: fixed` va malament a iOS; per a pantalles estretes s'usa un `::before` `position: fixed` amb la imatge, no `background-attachment`.
- **Pes**: la imatge fa ~530 KB. Es precacheja als dos service workers i se'n puja la versió de cache (`v4` a `v5`) perquè s'actualitzin.
- **Sense canvis de comportament**: només CSS i la llista de precache. Si cal, una classe per pantalla a `app.js`; `:has()` ja està en ús al projecte.

## Risks
- Contrast: la imatge és vistosa; cal comprovar el text a la TV i als panells amb la imatge real.
- Rendiment en mòbils antics amb `backdrop-filter`; es limita a panells grans, no a cada cel·la.
- Iconografia de la pantalla d'inici i de la TV poden tenir estils propis (`!important`); cal revisar sobreescriptures a `styles.css`.
