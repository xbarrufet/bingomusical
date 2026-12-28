# Proposal

## Why

Avui la música sona al dispositiu que Spotify marca com a «actiu», i l'organitzador no hi pot influir. Si té una pestanya de Spotify Web oberta al Chrome, la cançó sona allà i no al mòbil o a l'altaveu on volia, i no hi ha cap pista visible de per què.

## What Changes

- Nou endpoint d'organitzador per llistar els dispositius de Spotify disponibles.
- La pantalla de control (admin) mostra un selector de dispositiu amb botó de refrescar. Els dispositius restringits (que no accepten ordres) es mostren deshabilitats.
- L'elecció es desa a la partida i es pot canviar en qualsevol moment, també a mitja partida.
- Totes les reproduccions de la partida (Bingo, Discovery i Karaoke), la pausa i la represa fan servir el dispositiu triat.
- Si el dispositiu triat ja no hi és, la reproducció cau al comportament actual (dispositiu actiu) i l'organitzador en rep un avís.
- Sense dispositiu triat, el comportament és idèntic a l'actual.
- No calen nous scopes de Spotify: els actuals ja permeten llegir i controlar el reproductor.

## Capabilities

### New Capabilities
- `playback-device`: tria, persistència i ús del dispositiu de Spotify on sona la partida, amb avís quan cal fer fallback.

### Modified Capabilities
- `spotify-integration`: el requisit «Control de la reproducció» passa a respectar el dispositiu triat de la partida.

## Impact

- Backend: `server/spotify.js` (selecció de dispositiu), `server/routes/spotify.js` (llistat de dispositius), `server/routes/games.js` i serveis de joc/karaoke (acció per triar-lo i passar-lo a la reproducció), persistència a `game_config` de la partida.
- Frontend: `public/app.js` (pantalla de control) i estils.
- Docs: `docs/funcional.md`, `docs/tecnic.md`. Tests: `scripts/spotify-playback-test.js`.
- La TV vinculada no pot canviar el dispositiu (només l'organitzador).
