# Proposal

## Why

La classificació actual dedueix el guanyador a partir de la puntuació, però a Bingo i Hitster això no sempre representa qui ha fet Bingo o línia. L’organitzador ha de poder indicar explícitament el guanyador en finalitzar, mantenint la classificació d’encerts.

## What Changes

- Abans de tancar una partida Bingo o Hitster, l’administrador tria un guanyador en un desplegable obligatori.
- La classificació continua ordenada per encerts, amb el guanyador escollit al primer lloc i destacat visualment.
- Carrera conserva el comportament actual, amb el guanyador derivat de la puntuació.

## Capabilities

### New Capabilities

Cap.

### Modified Capabilities

- `game-finalization`: defineix la selecció explícita del guanyador i com es presenta junt amb la classificació de Bingo i Hitster.

## Impact

- Consoles d’administració de Bingo i Hitster, diàleg de finalització i vista de resultats.
- Endpoint de tancament de partida i càlcul/persistència de `finalResults`.
- Carrera i Descobriment mantenen el flux actual.
