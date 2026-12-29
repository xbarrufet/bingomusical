# Proposal

## Why

El taulell actual de Hitster BSO encara conserva cinc colors, però la distribució pot donar la sensació que cada fila segueix un patró. Volem un taulell més proper al disseny de referència: els cinc colors de joc, colors molt saturats i una distribució aleatòria global fàcil de llegir al mòbil.

## What Changes

- Mantenir els cinc colors i preguntes Hitster BSO Basic existents.
- Generar exactament cinc caselles de cada color i repartir les 25 caselles aleatòriament per tot el grid, sense exigir que cada fila contingui tots els colors.
- Fer que la generació sigui aleatòria global, també per a noves sales i nous jugadors.
- Actualitzar els colors visuals del taulell amb tokens més saturats i contrastats, seguint el disseny adjunt.
- Ajustar badges, estats marcats i controls perquè mostrin els cinc colors actius.
- Redissenyar la zona de resposta del jugador com una columna de controls a ample complet: radio buttons per verd/rosa, dropdown per morat i textbox per groc/blau.
- Fer que el botó d’enviament ocupi tot l’ample disponible i sigui fàcil de prémer en mòbil.
- Actualitzar les proves de domini, API i regressió per validar el recompte i la distribució.

## Capabilities

### New Capabilities

- `hitster-bso-grid`: Taulell Hitster BSO de cinc colors, amb recompte exacte, distribució aleatòria i presentació visual saturada.

### Modified Capabilities

- No n’hi ha cap d’arxivada; la capacitat Hitster BSO encara viu com a canvi pendent d’arxiu.

## Impact

- Backend: catàleg de colors, generació de targetes i preguntes/respostes Hitster.
- Frontend: grid del jugador, badges de color i estats visuals d’Admin/TV.
- Tests: proves de domini i flux HTTP Hitster.
- Compatibilitat: les partides noves mantindran els cinc colors; les partides ja persistides conservaran les caselles que ja tenen.
