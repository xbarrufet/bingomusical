# Proposal

## Why

Moltes vegades el grup ja té els cartrons físics (de bingo o de Hitster) i només necessita que l'aplicació faci sonar les cançons i les vagi descobrint. Avui cal crear una sala, esperar que s'hi connecti algú i generar cartrons, que en aquest cas no serveixen per a res.

## What Changes

- Afegir un nou tipus de joc **Descobriment** (`gameType: discovery`) al catàleg de jocs, disponible al wizard de creació.
- **Sense sala**: la partida no té lobby, ni jugadors, ni connexions. Es crea directament en estat `playing` i es pot començar a fer sonar cançons de seguida.
- **QR cap a la llista de cançons**: la TV manté el QR, però porta a una pàgina pública de només lectura amb la playlist (`número - títol - intèrpret`), ordenada per número, sencera o només amb les cançons ja descobertes segons l'opció triada.
- **Sense cartrons**: no es genera cap cartró ni es validen files/columnes; només cal una playlist.
- L'organitzador té el mateix control que al bingo: següent cançó aleatòria sense repetir, pausa/represa, revelar, lletra a la TV i finalitzar.
- **Opcions de visualització de la playlist** al pas de playlist del wizard: casella «Mostrar playlist» i, només si està marcada, casella «Mostrar només cançons ja descobertes». Es guarden com a opció general de la partida (no específica de Descobriment) perquè més endavant es puguin oferir a la resta de jocs. Descobriment la té marcada per defecte.
- La pantalla de TV mostra la cançó actual (revelada o no), l'historial de cançons descobertes i el QR a la llista (només si «Mostrar playlist» està activada), sense llista de jugadors.
- El wizard salta el pas de configuració del cartró per a aquest joc.

## Capabilities

### New Capabilities
- `discovery-game`: partida de descobriment de cançons sense sala, jugadors ni cartrons: creació, control per l'organitzador, vista de TV i exclusions.

### Modified Capabilities
Cap. Els requisits de `game-lifecycle`, `player-join-flow` i `bingo-card-generation` no canvien; s'apliquen només a les partides de bingo i el nou spec n'acota l'abast per al tipus `discovery`.

## Impact

- Codi: `server/games-catalog.js` (nou joc), `server/services/game-service.js` (`createGame` en `playing`, sense jugadors ni cartrons; `joinGame`/`heartbeat`/`markCell` rebutgen el tipus), `server/game.js` (`publicGame`), `public/app.js` (pas de playlist del wizard, `hostView`, `screenView` i la pàgina de llista a `/player`).
- API: `POST /api/games` accepta `gameType: discovery`; `GET /api/games/catalog` el llista; nou `GET /api/games/:id/songs` (públic, només `discovery`) per a la llista del QR.
- Fora d'abast: Hitster com a joc amb mecànica pròpia (ordenar per any), puntuacions, i persistir l'historial de cançons.
