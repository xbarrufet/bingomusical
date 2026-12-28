# Proposal

## Why

L'aplicació només ofereix jocs (Bingo, Descobriment). Falta una activitat de sala que no sigui un joc: un karaoke on la gent triï la cançó que vol cantar des del mòbil i la lletra surti a la TV mentre sona la música. Ja tenim sala, QR, jugadors, Smart TV, lletres sincronitzades i reproducció a Spotify; només falten la cerca de cançons i una cua de peticions.

## What Changes

- Nou botó «Karaoke» a la pantalla d'inici, al costat de «Nova partida». Crea la sala directament, sense wizard ni playlist, obre la finestra emergent de la pantalla i permet vincular una Smart TV, igual que una partida.
- Nou tipus de partida `karaoke` al catàleg de jocs, sense cartrons ni playlist. Usa jugadors, sala, QR de la sala, finalització i vinculació de TV existents.
- Cerca de cançons a Spotify (`GET /api/games/:id/karaoke/search`), amb un camp de text a la consola d'administració i a la pantalla de jugador. Els candidats surten en una llista; la lletra es comprova només en seleccionar-ne un.
- Cua de peticions: cada petició té jugador (o «Organitzador») i cançó. Si la cançó no té lletra (ni sense temps) no s'afegeix. Un jugador només pot tenir una cançó a la cua; l'organitzador no té límit. L'organitzador pot cancel·lar qualsevol petició i el jugador només la seva.
- Acció «Reprodueix» (`karaoke/play`) a la consola d'administració i a la barra de la TV: pren la primera petició de la cua, la fa sonar a Spotify i la mostra com a «ara sona». És l'única manera de fer sonar res; la cua no avança sola.
- La pantalla de TV reutilitza la de les partides: cançó actual, lletra, rellotge i botons de sincronització. S'hi afegeix la cua («Properes») i el QR/codi de la sala. Les lletres sense temps fan scroll automàtic proporcional a la durada, amb un indicador i els botons de sincronització.
- La consola d'administració de Karaoke és la del control de partida adaptada: cerca, cua amb «Cancel·la», «Reprodueix», «Vincular TV», sincronització de la lletra i «Finalitzar la sessió».
- Una Smart TV vinculada pot executar `karaoke/play`, a més de les accions que ja tenia. No pot cancel·lar peticions ni finalitzar.
- La reproducció d'una cançó de Karaoke no depèn de cap playlist: la lletra es descarrega en afegir la petició i el servidor la té a punt quan arriba el «Reprodueix».

## Capabilities

### New Capabilities
- `karaoke-session`: activitat Karaoke (tipus `karaoke`): creació de la sala des de l'inici, consola d'administració, finalització i pantalla de TV reutilitzada amb la cua visible.
- `karaoke-song-search`: cerca de cançons a Spotify amb candidats i comprovació de la lletra en seleccionar, des de l'administració i des del jugador.
- `karaoke-queue`: cua de peticions amb nom i cançó, límit d'una per jugador, cancel·lació i reproducció amb «Reprodueix».

### Modified Capabilities
- `home-screen`: afegeix el botó «Karaoke» al costat de «Nova partida».
- `player-join-flow`: un jugador que entra a una sala de Karaoke veu la pantalla de Karaoke (cerca, cua i les seves peticions) en lloc del cartró.
- `smarttv-control`: el token de la TV també permet `karaoke/play`, i la barra de la TV mostra «Reprodueix» en una sala de Karaoke.
- `tv-lyrics-display`: la lletra sense sincronització fa scroll automàtic proporcional a la durada (a Karaoke) i admet els botons de sincronització.
- `game-lifecycle`: el tipus `karaoke` s'accepta a la creació, no requereix playlist ni mínim de jugadors per començar, i tanca la sessió amb «Finalitzar».

## Impact

- `server/games-catalog.js`: definició `karaoke` (`usesPlayers: true`, sense playlist, `lyrics: always` fix).
- `server/spotify.js`: nova funció de cerca (`/v1/search`) amb el token de l'organitzador, i reproducció per URI.
- `server/services/game-service.js` i `server/routes/games.js`: rutes `karaoke/search`, `karaoke/request`, `karaoke/cancel` i `karaoke/play`; `play` reusa la lògica de `drawSong` (`drawn`, `playback`, lletra) però amb la cançó de la cua.
- `server/db` i `supabase/migrations`: taula nova `karaoke_requests` amb restricció d'unicitat per jugador i cançó pendent; versió en memòria per al mode simple.
- `public/app.js` i `public/styles.css`: botó d'inici, creació directa, consola de Karaoke, pantalla de jugador de Karaoke, cua a `screenView` i scroll de lletra plana.
- Sense dependències noves. Els límits de LRCLIB (`lyrics-rate-limiting`) no canvien: només es consulta una cançó per petició.
- Fora d'abast: auto-avanç de la cua en acabar la cançó, puntuació, vídeo, reordenar la cua, cançons que no siguin de Spotify.
