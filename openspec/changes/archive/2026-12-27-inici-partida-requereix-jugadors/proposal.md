# Proposal

## Why

A la pantalla de preparació, el botó "Inici Partida" sempre està actiu, i només en prémer-lo l'organitzador descobreix que no hi ha cap jugador connectat (error 400). Cal veure quants jugadors hi ha connectats i no poder començar sense com a mínim un.

## What Changes

- El botó d'inici de la pantalla de preparació mostra el nombre de jugadors connectats (p. ex. "Inici Partida · 3 jugadors").
- Mentre hi ha 0 jugadors connectats, el botó està **desactivat** i es mostra un missatge que explica per què.
- Quan es connecta el primer jugador, el botó s'activa automàticament; si tots es desconnecten, es torna a desactivar.
- El servidor ja rebutja l'inici sense jugadors connectats (400); es manté com a protecció.

## Capabilities

### New Capabilities

### Modified Capabilities
- `game-lifecycle`: l'inici de partida requereix, a la interfície, almenys un jugador connectat; el botó mostra el recompte i es desactiva a 0.

## Impact

- Frontend: `public/app.js` (`setupView`: recompte, estat del botó i etiqueta), `public/styles.css` (estat desactivat).
- Backend: cap canvi; ja valida els jugadors connectats a `start`.
