# Proposal

## Why

La pantalla inicial del Player necessita una entrada més directa i una presentació coherent amb el prototip aprovat. A més, el botó d’escaneig no funciona quan s’obre des de l’adreça local `192.168.x.x`, així que cal amagar-lo en aquest entorn.

## What Changes

- Actualitzar la pantalla d’entrada del Player segons el prototip [exploratory/player-home-mockup.html](../../../exploratory/player-home-mockup.html): sense indicador de passos, amb el logo petit de Bingo Musical i el títol en Momo Trust Display.
- Amagar el botó d’escaneig QR quan la pàgina s’obri des d’una adreça IPv4 dins de `192.168.0.0/16`; mantenir-lo visible en altres adreces.
- Mantenir l’entrada amb codi de sala i nom, i la resta del comportament de sessió existent.

## Capabilities

### New Capabilities

### Modified Capabilities

- `player-join-flow`: simplificar la presentació inicial i condicionar la disponibilitat de l’escàner QR segons l’adreça local.

## Impact

- Pantalla d’entrada del Player a `public/js/player/mobile.js` i estils de `public/styles.css`.
- Capacitat OpenSpec `player-join-flow`.
- El prototip visual existent a `exploratory/player-home-mockup.html` és la referència de disseny.
