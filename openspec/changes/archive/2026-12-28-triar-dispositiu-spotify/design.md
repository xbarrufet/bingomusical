# Design

## Context

La tria de dispositiu viu a `pickDevice`/`findDevice` de `server/spotify.js` i és global: `playSpotifySong` (Bingo, Discovery i Karaoke) i `playerCommand` (pausa i represa) criden `findDevice(organizerId)`. `playOnDevice` ja gestiona el 404 d'un dispositiu adormit transferint-hi la reproducció. Les partides es desen a memòria o a Supabase (`games.game_config`, jsonb). Les accions d'organitzador de `server/routes/games.js` passen `(game, data, organizer)` als serveis. Els scopes actuals ja cobreixen `/me/player/devices`.

## Goals / Non-Goals

**Goals:**
- Que l'organitzador pugui triar i canviar el dispositiu sense tocar la lògica de joc.
- Un únic punt de resolució de dispositiu, compartit per tots els jocs.

**Non-Goals:**
- Reproduir al navegador amb el Web Playback SDK.
- Triar dispositiu al wizard de creació o a la TV.
- Preferència de dispositiu a nivell d'organitzador.

## Decisions

- **El dispositiu es guarda a la partida (`game.deviceId`), dins `game_config`.** Sobreviu a la recuperació de partides obertes i Karaoke i Discovery l'hereten sense codi propi. No cal migració: `game_config` ja és jsonb. Alternatives: només al navegador (es perd en recuperar la partida) o a l'organitzador (els IDs de pestanyes web canvien cada cop).
- **`findDevice(organizerId, attempts, preferredId)` rep el dispositiu preferit.** Si és al llistat i no és restringit, el retorna; si no, cau a `pickDevice`. Així el fallback és el comportament actual i el canvi queda en un sol lloc. `playSpotifySong` i `playerCommand` reben el `deviceId` de la partida; el resultat porta un flag `fellBack` perquè la resposta pugui incloure l'avís. Alternativa: fallar si el dispositiu no hi és, descartada perquè talla la partida davant dels jugadors.
- **Acció d'organitzador `device`** (`POST /api/games/:id/device` amb `{ deviceId }`, o `null` per tornar a automàtic), fora de `TV_ACTIONS` perquè la TV no la pugui fer. Valida el dispositiu contra el llistat de Spotify abans de desar-lo.
- **`GET /api/spotify/devices`** retorna una llista normalitzada (`id`, `name`, `type`, `isActive`, `isRestricted`) i no es cacheja.
- **L'avís viaja a la resposta de la partida** (`playbackWarning`, no persistit) i la pantalla de control el mostra. Que no sigui persistit evita un avís vell en recuperar la partida.
- **UI:** `<select>` amb opció «Automàtic (dispositiu actiu)» i botó de refrescar a la capçalera de control. Els restringits van amb `disabled`. La llista es carrega en obrir la pantalla i en refrescar, no en bucle, perquè Spotify limita la freqüència de peticions.

## Risks / Trade-offs

- [L'ID d'un dispositiu web canvia en recarregar la pestanya] → el fallback avisat evita que la partida es talli; l'organitzador pot triar-lo de nou.
- [Un dispositiu adormit no surt al llistat] → es reutilitza el reintent de `findDevice`; el botó de refrescar cobreix la resta.
- [Una crida extra a `/me/player/devices` en cada pausa] → ja existia (`findDevice` la feia), no n'afegim cap.
- [Dispositiu triat i `is_restricted` canviat després] → es valida també en reproduir, no només en triar.
