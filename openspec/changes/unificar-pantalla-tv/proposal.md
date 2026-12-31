# Proposal

## Why

La pantalla de TV té dues implementacions paral·leles: `screenView` (Bingo, Descobriment i Karaoke) i `hitsterScreenView` (Hitster BSO i Custom). Dupliquen el QR, la sala d'espera, el botó «Començar partida», Pausa/Revela/Nova cançó, la fitxa de la cançó revelada i el polling, i divergeixen cada cop que es retoca la UX (les dues últimes PR van haver d'alinear l'inici de partida a mà als dos llocs). A més, el codi és molt dens (línies de centenars de caràcters, closures de 150 línies) i costa de mantenir.

## What Changes

- Una única pantalla de TV (shell) per a Bingo, Descobriment i Hitster BSO/Custom, amb tres zones: estat/pregunta (per joc), fitxa de cançó revelada (comuna) i zona inferior esquerra (per joc); a la dreta, QR + jugadors i els botons.
- Sala d'espera idèntica per a tots els jocs. Descobriment mostra, al lloc del QR i dels jugadors, un placeholder «Aquesta partida no accepta jugadors».
- Botons comuns **Començar partida / Pausa-Reprèn / Revela / Nova cançó** (a Hitster, «Nova pregunta») a la TV; cada joc només indica a quin endpoint crida cada acció.
- Fitxa de cançó revelada comuna (portada, títol, artista, any) per a tots els jocs.
- Zona inferior esquerra per joc: Bingo, lletres o llista de números; Hitster BSO, informació de la pel·lícula; Hitster Custom, zona reservada sense contingut de moment (la lletra queda per a més endavant).
- **BREAKING (UI):** la revisió i edició de dades de Hitster («Editar dades», «Dades OK») desapareix de la TV vinculada. Queda només a la consola d'administració, que ja la té. No bloqueja el flux de la partida.
- Refactor de densitat dels fitxers tocats: funcions petites, plantilles HTML llegibles i mòduls `shell.js`, `adapters/bingo.js` i `adapters/hitster.js`.
- **Fora d'abast:** la lletra a Hitster (ara `lyricsMode` és `off` per a tots els Hitster) i Karaoke. Karaoke no es toca ni canvia de comportament; el seu flux a la TV queda tal com està.

## Capabilities

### New Capabilities

- `tv-screen-shell`: Estructura i comportament comuns de la pantalla de TV de Bingo, Descobriment i Hitster: sala d'espera, QR/jugadors o placeholder, botons de control, fitxa revelada i zones per joc.

### Modified Capabilities

Cap.

## Impact

- Frontend: `public/js/screen/screen.js`, `hitster-screen.js`, `tv-controls.js`; nous `shell.js` i `adapters/`. `public/styles.css` per als canvis de layout.
- Backend: cap canvi previst.
- Specs relacionades: `tv-screen-layout`, `smarttv-control`. El canvi `validar-dades-hitster-custom` (complet, encara sense arxivar) dona «Dades OK» a la TV i queda superat en aquest punt.
- Tests a vigilar: `hitster-screen-test`, `smarttv-test`, `frontend-modules-test`, `admin-console-test`, `karaoke-test`, `karaoke-tv-logging-test`.
