# Proposal

## Why

La pantalla de TV reparteix l'espai de manera poc útil per a una sala: la llista de jugadors ocupa la part principal i la lletra queda comprimida sota la casella de la cançó. La lletra és el que el públic vol llegir de lluny, i la informació de la cançó revelada hauria de ser compacta i previsible.

## What Changes

- La columna dreta de la TV mostra el QR i, a sota, la llista de jugadors.
- La columna esquerra es divideix en dues franges fixes: el 25% superior per a la casella de la cançó i el 75% inferior reservat a la lletra.
- La casella de la cançó (tant "Endevina-la!" com revelada) ocupa sempre el 25% de l'alçada de la pantalla. Revelada, mostra a l'esquerra la imatge a tota l'alçada de la franja i a la dreta, apilats en vertical, el títol (font més gran), el cantant i l'any.
- La lletra passa a ocupar la franja del 75%, amb tipografia més gran.

## Capabilities

### New Capabilities
- `tv-screen-layout`: distribució de la pantalla de TV (QR, jugadors, casella de cançó i lletra).

### Modified Capabilities

## Impact

- `public/app.js`: plantilla i render de `screenView`.
- `public/styles.css`: regles `.screen-*` (layout, casella de cançó, lletra).
- La lògica de lletres i dades no canvia. Sense canvis d'API.
- Nota: el canvi pendent `afegir-lletres-pantalla-tv` defineix el comportament de la lletra; aquest només n'afecta la ubicació i la mida.
