# Proposal

## Why

Avui un jugador que arriba quan la partida ja ha començat és rebutjat (409), i només pot tornar si ja tenia cartró. A les partides en directe és habitual que algú arribi tard o perdi la sessió del navegador; ha de poder entrar sense dependre de l’organitzador.

## What Changes

- Permetre que un jugador entri a una partida en estat `playing` introduint nom i codi de sala.
- Nom que no existeix a la partida: es crea el jugador i se li genera un cartró aleatori amb les cançons ja extretes marcades.
- Nom que ja existeix a la partida: es retorna el seu cartró original amb les cançons ja extretes marcades.
- Aquests dos casos substitueixen el rebuig actual “La partida ja ha començat i no admet nous jugadors”.
- Es manté el límit de 40 jugadors i el rebuig de noms duplicats mentre la partida és a `lobby`.

## Capabilities

### New Capabilities

### Modified Capabilities
- `player-session`: l’entrada a una partida en curs deixa de ser rebutjada i passa a crear el cartró (nom nou) o recuperar-lo (nom existent).

## Impact

- `server/routes/games.js`: handler de `join`.
- `server/game.js`: reutilitza `createCard` (ja marca les cançons extretes).
- `public/app.js`: el formulari d’entrada del Player ja envia només el nom; cal verificar que no mostri el rebuig anterior.
- Seguretat: recuperar per nom sense token permet a qui coneix el nom prendre la sessió d’aquell jugador (vegeu design.md).
