# Proposal

## Why

Les pantalles de TV de Hitster no mostren ara el QR de la sala durant el lobby, de manera que els jugadors han d’introduir el codi manualment o rebre l’enllaç per una altra via. El QR ha d’ajudar a omplir la sala abans de començar, però no ha d’ocupar espai quan la partida ja està en joc.

## What Changes

- Mostrar a la pantalla de TV i a la finestra emergent de pantalla el QR que obre `/player?room=<codi>` mentre la partida és al lobby.
- Mostrar també el codi/enllaç de sala associat al QR perquè sigui usable si no es pot escanejar.
- Eliminar el QR i la informació d’entrada quan la partida passa a `playing`.
- Aplicar el comportament a les pantalles de Hitster BSO, Hitster musical i Hitster Custom.
- Mantenir l’entrada tardana existent si un jugador ja disposa de l’enllaç directe, encara que el QR ja no sigui visible.

## Capabilities

### New Capabilities

- Cap.

### Modified Capabilities

- `tv-screen-layout`: la columna de la TV mostrarà el QR només durant el lobby de Hitster i el retirarà en començar la partida.

## Impact

- `public/app.js` i l’HTML/CSS de la pantalla Hitster per generar i presentar el QR en estat `lobby`.
- Reutilització de la ruta existent `/player?room=<codi>` i de la resolució d’origen de xarxa usada per les pantalles públiques.
- Tests de pantalla i de transició `lobby` → `playing`.
- No s’afegeixen endpoints ni dependències noves.
