# Design

## Context

La vista actual de `renderCard` construeix una graella interactiva senzilla amb classes `.bingo-grid` i `.cell`. La nova presentació s’ha d’aplicar només a la vista del jugador, reutilitzant l’estat de cartró i el marcatge existent. La referència visual és el fitxer arrel `carto_sample.png`.

## Goals / Non-Goals

**Goals:**

- Reorganitzar el markup del cartró perquè la capçalera mostri la identificació del jugador i la graella tingui aparença de cartró tradicional.
- Fer visibles de manera consistent el número i el text de cada tema, inclosa la casella lliure central.
- Mantenir el marcatge client-side, el refresc de la cançó actual i la compatibilitat responsive.

**Non-Goals:**

- No canviar la generació aleatòria dels cartrons ni l’API de partides.
- No convertir el cartró en una imatge ni afegir dependències externes de tipografies o gràfics.
- No modificar la pantalla de l’organitzador ni la selecció de playlists.

## Decisions

- **Markup específic per al cartró:** afegir una capçalera de cartró i un contenidor visual al voltant de la graella dins `renderCard`, perquè el títol i l’estil siguin part del DOM i accessibles, en lloc de dibuixar-los en un canvas.
- **Estil CSS sense dependències:** reproduir la jerarquia de la mostra amb colors, vores, ornaments tipogràfics i espaiat en CSS. Això manté la càrrega lleugera i permet adaptar la graella a mòbils petits.
- **Identificació textual exacta:** construir el títol amb `BINGO MUSICAL - CARTRÓ ${state.player.name}` i escapar el nom igual que la resta de contingut d’usuari.
- **Compatibilitat amb l’estat existent:** conservar les classes d’estat `marked` i `free`, així com els listeners actuals de `.cell:not(.free)`.

## Risks / Trade-offs

- [Textos llargs o noms de jugador extensos] → limitar-ne l’impacte amb `overflow-wrap`, mida fluida i una capçalera adaptable, sense truncar el nom visible.
- [Molts textos en una cel·la petita] → usar tipografia fluida i trencament de línia; validar visualment en amplades mòbils habituals.
- [Diferència entre la mostra i el disseny web] → prendre la imatge com a referència de composició, colors i jerarquia, mantenint una versió interactiva i responsive.

## Migration Plan

1. Actualitzar l’HTML generat per `renderCard` i els estils del cartró.
2. Executar comprovacions de sintaxi i obrir la vista de jugador amb una partida de prova.
3. Si hi ha regressió visual, revertir només els canvis de `renderCard` i les regles CSS noves; no cal migració de dades.
