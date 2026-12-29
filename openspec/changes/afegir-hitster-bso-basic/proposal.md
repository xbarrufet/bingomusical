# Proposal

## Why

El catàleg Hitster de pel·lícules i sèries ja existeix, però encara no es pot utilitzar per jugar. Cal tancar un primer cicle jugable de Hitster BSO amb preguntes, respostes temporitzades, taulell de colors i detecció de guanyadors.

## What Changes

- Afegir `Hitster BSO` al wizard de creació de partides.
- Implementar únicament el grau de dificultat `Basic`.
- Permetre configurar la durada de la cançó, amb 25 segons per defecte.
- Utilitzar directament tot el catàleg Hitster actiu, sense seleccionar playlists.
- Crear taulells de 5×5 amb cinc caselles de cadascun dels cinc colors, distribuïdes aleatòriament.
- Implementar rondes iniciades manualment per l’administrador i tancades automàticament pel servidor quan expira el temps.
- Implementar les cinc preguntes Basic: tipus de mitjà, abans/després de 2000, dècada, títol i any amb marge de ±4.
- Mostrar controls de resposta diferents al jugador segons el color.
- Mostrar a administració i TV qui ja ha respost i revelar les respostes quan acaba el temps.
- Validar automàticament les respostes de tipus sí/no i numèriques; deixar la resposta de títol pendent de validació de l’administrador.
- Permetre marcar una casella del color de la pregunta després d’una resposta correcta.
- Detectar línies horitzontals, verticals i diagonals, acceptant diversos guanyadors en la mateixa ronda.

## Capabilities

### New Capabilities

- `hitster-bso-game`: Cicle de joc Hitster BSO Basic, incloent rondes, preguntes, respostes, taulells de colors, validació i victòria.

### Modified Capabilities

- `game-creation-wizard`: El wizard ofereix Hitster BSO, les seves opcions Basic i la creació de sala sense playlist.
- `game-lifecycle`: Les partides Hitster BSO tenen configuració pròpia, inici de sala, rondes temporitzades i finalització per guanyadors.

## Impact

- Backend: catàleg de jocs, servei de partides, estat persistent, noves accions de ronda/resposta/marcatge i reproducció d’entrades del catàleg per `spotify_id`.
- Frontend: wizard, administració, pantalla TV i pantalla de jugador amb experiències específiques de Hitster BSO.
- Dades: les partides Hitster conservaran l’estat de la ronda, les respostes, el taulell de cada jugador i els guanyadors.
- Compatibilitat: Bingo, Descobriment, Karaoke i les partides existents continuen funcionant sense canvis de comportament.
