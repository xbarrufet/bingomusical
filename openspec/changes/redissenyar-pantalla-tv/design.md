# Design

## Context

`screenView` (`public/app.js`) genera una graella de dues columnes: `.screen-status` (esquerra: jugadors, `.screen-reveal`, `.screen-lyrics`) i `.screen-qr` (dreta). `render` pinta jugadors i la casella; `refreshLyrics` pinta `#screen-lyrics` sense dependre de la seva posició. Els estils són a `public/styles.css` (`.screen-*`).

## Goals / Non-Goals

**Goals:**
- Reordenar la pantalla: QR + jugadors a la dreta; casella (25%) + lletra (75%) a l'esquerra.
- Alçades fixes que no canviïn en revelar.

**Non-Goals:**
- Canvis a l'API, a la lògica de sincronització de la lletra o a la vista mòbil/admin.

## Decisions

- **Mantenir els ids** (`screen-players`, `screen-reveal`, `screen-lyrics`) i només moure'ls a la plantilla; així `render` i `refreshLyrics` canvien poc.
- **Esquerra amb grid de files `25fr 75fr`** i `.screen-layout` amb alçada de viewport (`100vh` menys padding), de manera que el 25% sigui sobre l'alçada de la pantalla. Cada franja amb `min-height:0` i `overflow:hidden`.
- **Casella revelada**: markup `<img>` + `<div class="screen-song-text">` amb `<b>` (títol, més gran), `<strong>` (cantant) i `<small>` (any); `img` amb `height:100%`, `aspect-ratio:1`. S'elimina el text "Cançó N" de la casella revelada (no demanat) — suposició.
- **Dreta amb flex en columna**: QR (mida limitada per l'alçada) i `.screen-players` amb `flex:1; overflow:auto`.
- **Lletra**: la franja es manté sempre al DOM; quan `hidden` es mostra un contenidor buit reservat (no col·lapsa). Mida de font més gran; el text pla fa scroll/retall dins la franja i la sincronitzada manté el vers actiu centrat.
- **Mòbil (<760px)**: les franges passen a apilar-se amb alçades naturals; la TV és el cas principal.

## Risks / Trade-offs

- Franja buida del 75% quan no hi ha lletra: es tria coherència d'alçada sobre aprofitar l'espai.
- Pantalles molt baixes: el 25% pot quedar petit; s'usa `clamp` a les fonts.
