# Proposal

## Why

El feedback de victòria al player ha de dependre d’una decisió del servidor, no de cap càlcul o inferència a la interfície. El servidor ha de lliurar l’estat final i el resultat individual del jugador en la mateixa resposta perquè la pantalla final es pugui mostrar de manera coherent.

## What Changes

- La resposta de player per una partida finalitzada inclourà el resultat autoritatiu del participant (`winner` o `participant`) juntament amb `status: finished`.
- El player mostrarà la felicitació i el confeti exclusivament segons aquest resultat; no deduirà la victòria dels punts o de la classificació.
- La resposta final de Carrera mantindrà també la classificació completa, i el logo continuarà portant a l’entrada per buscar una altra sala.

## Capabilities

### New Capabilities

Cap.

### Modified Capabilities

- `player-session`: defineix el resultat final autoritatiu del participant i la presentació al player.

## Impact

- Contracte de la vista `GET /api/games/:id?view=player` quan una partida és `finished`.
- Renderitzat i polling de finalització dels players de Bingo, Hitster i Carrera.
- Proves del resultat final i de les respostes de player.
