# Proposal

## Why

El projecte ja té la mecànica jugable de Hitster BSO, però aquesta està lligada a un catàleg de pel·lícules i sèries. Els JSON musicals de Hitster ja contenen més de 500 cançons classificades en blocs com «Bingo Español» i «Temazos», però encara no existeixen un catàleg persistent, una importació ni un joc que utilitzi aquesta classificació.

## What Changes

- Afegir el joc `hitster-music`, separat de `hitster-bso`, amb les mateixes bases de sala, taulell, rondes, playback i marcatge.
- Crear un catàleg musical persistent amb blocs i cançons, incloent `spotify_id`, cançó, intèrpret, tipus d’intèrpret, any i metadades de MusicBrainz.
- Afegir la importació per lots dels JSON amb format `Hitster_bloque` i `canciones`, amb validació, normalització i operació atòmica.
- Fer que el wizard seleccioni un bloc musical en lloc d’una playlist de Spotify i guardi el bloc seleccionat dins la partida.
- Implementar les preguntes Basic i Expert de música segons el color:
  - Basic: persona/grup, abans/després de 2000, any amb marge de ±4, dècada i any amb marge de ±2.
  - Expert: títol exacte, any exacte, artista o banda, dècada i any amb marge de ±3.
- Fer que les rondes seleccionin cançons actives del bloc escollit i no repeteixin cançons dins la partida.
- Permetre el mateix playback aleatori i la pausa automàtica al deadline que Hitster BSO.
- Mantenir intactes Hitster BSO, Bingo, Descobriment i Karaoke.

## Capabilities

### New Capabilities

- `hitster-music-catalog`: Catàleg de blocs i cançons musicals, importació JSON i administració de les entrades.
- `hitster-music-game`: Partida Hitster musical amb rondes, preguntes Basic/Expert, respostes, taulell i victòria.

### Modified Capabilities

- `game-creation-wizard`: El wizard ofereix Hitster musical i permet seleccionar el bloc musical.
- `game-lifecycle`: La creació i l’inici de Hitster musical depenen d’un bloc actiu i conserven la selecció a la partida.
- `hitster-bso-playback`: El playback aleatori i la pausa al deadline s’apliquen també a Hitster musical.

## Impact

- Backend: noves taules, migració Supabase, repositoris, servei d’importació, API de catàleg i lògica de joc musical.
- Frontend: nova opció del wizard, selector de blocs, pantalles Admin/TV/player i controls de resposta específics.
- Persistència: noves dades de blocs, cançons, configuració de partida i estat de rondes.
- Tests: proves del format JSON, imports, selecció de bloc, regles de colors Basic/Expert, playback i flux HTTP complet.
