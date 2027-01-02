# Proposal

## Why

Quan una partida s’acaba, la TV i l’administració no ofereixen un resum útil dels resultats. Cal fer visible el final i la classificació de manera coherent per als jocs disponibles.

## What Changes

- Mostrar a la SmartTV una pantalla final comuna amb guanyador o guanyadors empatats, classificació i acció «Nova partida».
- Afegir confeti a la pantalla final de TV.
- Mostrar la classificació final a l’administració.
- Finalitzar Bingo i Hitster manualment des del control d’administració; permetre també finalitzar Carrera manualment i mantenir-ne els límits automàtics de punts o rondes.
- Ordenar Bingo per caselles plenes, Hitster per encerts totals i Carrera per puntuació. Descobriment només mostra la llista de jugadors.
- Conservar o preparar les dades necessàries per presentar resultats després de finalitzar.

## Capabilities

### New Capabilities

### Modified Capabilities

- `game-finalization`: defineix les classificacions, els guanyadors empatats i els activadors de finalització dels jocs.
- `tv-screen-layout`: defineix la pantalla final comuna i el confeti a la SmartTV.
- `admin-game-console`: defineix la classificació final i l’acció de finalitzar Carrera des de l’administració.
- `smarttv-control`: manté la vinculació en només lectura després del final perquè la TV pugui mostrar resultats i renovar la vinculació quan es demani una partida nova.

## Impact

- Cicle de vida i vista pública de partida a `server/services/game-service.js` i `server/game.js`.
- Estat i puntuacions de Carrera a `server/services/carrera-rules.js` i `server/db/carrera-state.js`.
- Renderitzat de final a `public/js/screen/shell.js` i els adaptadors de jocs.
- Consoles d’administració a `public/js/admin/host.js`, `hitster-admin.js` i `carrera.js`.
- Estils de SmartTV i administració.
