# Proposal

## Why

El cartró actual és una graella interactiva genèrica i no reflecteix el disseny de cartró tradicional que defineix `carto_sample.png`. Cal donar-li una presentació més clara i imprimible, identificant cada cartró amb el nom del jugador i mantenint la identitat de Bingo Musical.

## What Changes

- Redissenyar la vista del cartró mòbil segons la referència visual `carto_sample.png`: capçalera destacada, marc de cartró, cel·les amb numeració i informació del tema, i estil decoratiu coherent.
- Mostrar a la capçalera exactament el text `BINGO MUSICAL - CARTRÓ [nom jugador]`, substituint `[nom jugador]` pel nom real del jugador.
- Conservar la casella lliure central i la interacció de marcatge de les cançons.
- Fer que el nou disseny sigui responsive i usable des de mòbil.

## Capabilities

### New Capabilities

- `bingo-card-presentation`: Presentació visual i identificació dels cartrons de bingo musical.

### Modified Capabilities

## Impact

- `public/app.js`: estructura i renderitzat del cartró del jugador.
- `public/styles.css`: estil visual del cartró, capçalera, graella i adaptació responsive.
- `carto_sample.png`: referència visual del nou disseny; no es modificarà.
- No cal canviar l’API ni la generació de playlists/cartrons existent.
