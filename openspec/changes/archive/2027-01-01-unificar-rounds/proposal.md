# Proposal

## Why

Avui el servidor modela «el que sona ara» de dues maneres incompatibles. Bingo, Discovery i Karaoke guarden un historial a `game.drawn[]` (taula `draws`). Hitster guarda una sola `game.hitster.currentRound`, amb noms de camp propis (`trackTitle`, `artistName`, `releaseYear`) i sense historial, només `usedSoundtrackIds`.

El rellotge de reproducció (`publicPlayback`) i la lletra (`lyricsPayload`) depenen de `drawn`. Per això Hitster no pot tenir lletra, i cada funcionalitat nova de «cançó actual» s'ha d'implementar dues vegades.

## What Changes

- Un únic concepte, la **ronda**. `game.rounds[]` és l'historial i la ronda actual és `rounds.at(-1)`.
- Cada ronda té la cançó amb una forma comuna (`spotifyId`, `uri`, `title`, `artist`, `year`, `cover`, `durationMs`) i `startedAt`, `revealed` i `deadlineAt` opcional.
- Les dades pròpies de cada joc van a `extra`:
  - Hitster: color, dificultat, pregunta, respostes, solució, revisió i estat.
  - Karaoke: `requestedBy` i `requestId`.
- `playlistNumber` (número del cartró) puja a l'arrel de la ronda i és `null` a Hitster i Karaoke. `number` continua sent l'ordre d'extracció.
- El temps del Bingo és informatiu: la mateixa `deadlineAt` que Hitster, però sense efecte sobre el flux. La TV en mostra el compte enrere. El temps és un camp opcional «Temps per cançó» (`config.songSeconds`, 1–600 s) al wizard de Bingo i Discovery; si es deixa buit no hi ha compte enrere ni `deadlineAt`.
- Persistència: columna `games.rounds jsonb`. Desapareix la taula `draws`. `game_config.hitster` es redueix a `{ skippedTrackIds, correctColors }`; `usedSoundtrackIds` es deriva de `rounds` i `prepare` deixa de persistir-se. `games.playback` no canvia.
- En tancar la partida s'esborra `rounds`, perquè no es volen resultats de partides tancades.
- `publicGame` deriva `drawn` i `hitster.round` des de `rounds`, de manera que **el contracte públic no canvia** per a TV, jugador i admin. Sempre emet `playlistNumber`, i els clients poden esborrar els fallbacks `playlistNumber || number`.
- `publicPlayback` i `lyricsPayload` llegeixen la ronda actual. Això desbloqueja la lletra a Hitster Custom, però activar-la no forma part d'aquest change.
- **BREAKING (només operatiu):** les partides obertes en el moment del desplegament es perden. No hi ha lector del format antic ni migració de dades.

## Capabilities

### New Capabilities

### Modified Capabilities
- `tv-screen-layout`: la casella de la cançó mostra el compte enrere de la ronda quan la partida té temps per cançó.
- `game-creation-wizard`: Bingo i Discovery permeten configurar un «Temps per cançó» opcional.

## Impact

- **Spec-level:** el refactor de rondes és intern, però el compte enrere del Bingo és comportament nou i visible, per això hi ha dos deltas (`tv-screen-layout`, `game-creation-wizard`). Si s'activa la lletra a Hitster, aquest comportament seria un canvi de spec (`hitster-bso-game`, `tv-lyrics-display`), però queda fora d'aquest change.
- **Servidor:** `server/game.js`, `server/services/game-service.js`, `server/services/hitster/*`, `server/services/karaoke-service.js`, `server/services/bingo-service.js`, `server/services/discovery-service.js`, `server/lyrics/{lyrics,playback}.js`, `server/services/game-support.js`.
- **Persistència:** `server/db/repositories-{common,supabase,local}.js` i una nova migració a `supabase/migrations/`.
- **Clients:** només la neteja dels fallbacks a `public/js/admin/host.js`, `public/js/screen/played-grid.js` i `public/js/screen/adapters/bingo.js`.
- **Fora d'abast:** activar la lletra a Hitster.
