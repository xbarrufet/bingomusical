# Proposal

## Why

Durant una partida de bingo, el jugador no pot consultar la llista de cançons sense sortir del cartró, i la pantalla de llista (feta per Descobriment) no és accessible des del player. A més, una partida de Descobriment no té sala ni jugadors, però si des de `/player` s'escaneja el QR de llista de la TV avui es mostra l'error «no admet jugadors».

## What Changes

- **Botó al cartró**: si l'organitzador ha activat «Mostrar playlist» a una partida de bingo, la pantalla de cartró té un botó petit a dalt a la dreta que mostra la llista de cançons d'aquella mateixa partida; la llista té un botó equivalent, també a dalt a la dreta, per tornar al cartró. Sense escanejar res.
- **Opció al wizard de bingo**: el pas de playlist exposa «Mostrar playlist» i «Mostrar només cançons ja descobertes» també per a bingo (per defecte desactivades).
- **Endpoint de cançons** (`GET /api/games/:id/songs`): també serveix partides de bingo amb `show` cert.
- **Escaneig del QR de llista des de `/player`**: si el QR és d'una partida de Descobriment, s'obre la llista (en lloc de l'error) sense botó per anar al cartró, perquè no hi ha cartró ni partida on unir-se.

## Capabilities

### New Capabilities

### Modified Capabilities
- `discovery-game`: l'endpoint de cançons i les opcions de playlist s'estenen a bingo; la llista s'obre des del player amb el QR.
- `player-join-flow`: l'escaneig del QR dins del player detecta Descobriment i obre la llista.

## Impact

- `public/app.js`: `renderCard` (panells + botons), `songListView` (reutilitzable), callback d'escaneig a `mobileView`, wizard (casella de playlist per a bingo).
- `public/styles.css`: panell lliscant.
- `server/services/game-service.js`: endpoint de cançons (deixa de limitar-se a Descobriment); `server/games-catalog.js` si cal.
- Cap canvi de BD: `playlistDisplay` ja es desa a `game_config`.
