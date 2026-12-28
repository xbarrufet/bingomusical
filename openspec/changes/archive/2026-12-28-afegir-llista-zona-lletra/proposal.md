# Proposal

## Why

A la TV de Descobriment la zona de la lletra queda buida quan no hi ha lletra per mostrar (lletra desactivada, `after-reveal` abans de revelar, o cançó sense lletra). Aquest espai pot servir de pista: la mateixa llista de cançons que s'ofereix per QR es pot veure directament a la pantalla.

## What Changes

- Si `playlistDisplay.show` és cert, la TV mostra la llista `número - títol - intèrpret` (ordenada per número) a la zona de la lletra, amb les mateixes condicions que el QR: tota la playlist, o només les cançons revelades si `onlyDiscovered` és cert.
- Quan hi ha lletra per mostrar, la llista desapareix i es veu la lletra; quan la lletra deixa de mostrar-se, la llista torna.
- Si `show` és fals, la zona es comporta com fins ara.
- Sense canvis a l'API: es reutilitza `GET /api/games/:id/songs`.

## Capabilities

### New Capabilities
Cap.

### Modified Capabilities
- `discovery-game`: nou requisit de llista a la zona de la lletra de la TV.

## Impact

- Codi: `screenView` a `public/app.js` (càrrega i pintat de la llista a `#screen-lyrics`) i regles CSS de `.screen-lyrics`/llista a `public/styles.css`.
- Sense canvis de servidor, base de dades ni dependències.
- Fora d'abast: canviar la llista lateral «Cançons descobertes» i el QR, que es mantenen.
