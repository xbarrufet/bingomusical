# Design

## Context
`setupView` fa polling cada 500 ms i `render(data)` pinta els jugadors i fa `startButton.disabled = false` sempre. `GET /api/games/:id` ja retorna `connected` per jugador (actiu en els últims 30 s). El servidor ja valida l'inici amb `connectedPlayers`.

## Decisions
- **Recompte**: `data.players.filter(p => p.connected).length`, el mateix criteri que fa servir el servidor, de manera que el botó i el 400 no es contradiguin.
- **Botó**: a `render`, `disabled = connected === 0` i etiqueta "Inici Partida · N jugador(s)" (singular/plural). Amb 0, etiqueta "Inici Partida".
- **Missatge**: a `#setup-status`, "Cal almenys un jugador connectat per començar." mentre 0, i s'esborra en haver-n'hi. No trepitja els missatges d'error o de progrés de l'inici.
- **Durant l'inici**: el handler de `#start-game` desactiva el botó i canvia el text; `render` no ha de reactivar-lo ni canviar l'etiqueta mentre l'inici és en curs (cal una marca `starting`). En error, es restaura l'etiqueta amb el recompte actual.
- **Sense canvis al backend.**

## Risks
- `connected` depèn de l'últim latido (30 s), de manera que un jugador pot trigar uns segons a comptar o a deixar de comptar.
- Cal evitar la cursa entre el polling i l'estat "Iniciant...".
