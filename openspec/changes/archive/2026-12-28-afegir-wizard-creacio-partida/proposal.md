# Proposal

## Why

Avui "Nova Partida" crea la sala directament amb la primera playlist de Spotify i la graella del cartró és fixa (variables d'entorn globals, 5 cançons per fila). L'organitzador no pot triar com és el joc, i l'app només està pensada per al Bingo. Volem que l'app suporti diversos jocs (Bingo ara, Hitster més endavant) i que cada partida es configuri en un flux guiat.

## What Changes

- Nou assistent (wizard) d'una sola pantalla per crear la partida, en 3 passos:
  1. **Joc i configuració**: triar el joc (Bingo disponible; Hitster visible però "Aviat") i configurar-lo.
  2. **Llista de Spotify**: triar la playlist.
  3. **Inici del joc**: sala creada, codi de sala, jugadors connectats i botó d'inici (el que avui és la pantalla de preparació, sense el selector de playlist).
- Configuració del Bingo per partida: **nombre de files**, **nombre de columnes** i **nombre de caselles amb cançó per fila**. Els valors per defecte continuen sent 3 files, 9 columnes i 5 per fila.
- La partida desa el tipus de joc i la seva configuració; el generador de cartrons usa la configuració de la partida en lloc de les variables d'entorn.
- "Nova Partida" a la pantalla principal obre el wizard en lloc de crear la sala amb la primera playlist.
- `POST /api/games` accepta `gameType` i `config`, i els valida (inclosa la compatibilitat amb el nombre de cançons de la playlist).

## Capabilities

### New Capabilities
- `game-creation-wizard`: flux guiat de creació de partida en 3 passos, catàleg de jocs disponibles i validació de la configuració abans de crear la sala.

### Modified Capabilities
- `game-lifecycle`: la creació de partida rep tipus de joc i configuració, i la desa amb la partida.
- `bingo-card-generation`: la graella (files, columnes i caselles per fila) surt de la configuració de la partida; les variables d'entorn passen a ser només valors per defecte.

## Impact

- Frontend: [public/app.js](public/app.js) (`home`, `setupView`, nova vista del wizard) i [public/styles.css](public/styles.css).
- Backend: [server/routes/games.js](server/routes/games.js) (validació i desament de `gameType`/`config`), [server/game.js](server/game.js) (`createCard` i `cardPattern` amb paràmetres per partida), [server/config.js](server/config.js) (límits i valors per defecte), [server/db/repositories.js](server/db/repositories.js) (persistir i rehidratar `rows`/`columns` del cartró).
- Base de dades: nova migració de Supabase amb `game_type` i `game_config` a `games`. Les partides existents queden com a Bingo amb la configuració per defecte.
- Fora d'abast: la mecànica del Hitster; canviar la configuració d'una sala ja creada; canviar el sistema de numeració per rangs de columna.
