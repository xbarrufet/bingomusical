# Proposal

## Why

Si l'administrador tanca la finestra o el navegador, perd l'enllaç a la partida (`?setup=` / `?admin=`) i no hi pot tornar, tot i que la partida segueix guardada. Cal poder recuperar-la i també tancar les que ja no calen.

## What Changes

- La pantalla d'inici de l'organitzador autenticat mostra les seves **partides obertes** amb data i hora de creació, nombre de jugadors i cançons reproduïdes.
- Cada partida oberta té un botó **Recuperar** que porta a la pantalla de preparació (si és `lobby`) o a la de control (si és `playing`).
- Cada partida oberta té un botó **Tancar** que la passa a `finished`.
- Nou endpoint `GET /api/games` (obertes de l'organitzador) i `POST /api/games/:id/close`.
- Els jugadors d'una partida tancada veuen el missatge "Partida finalitzada"; no s'hi pot entrar de nou.
- No es mostra historial de partides tancades (queden guardades però no es llisten).

## Capabilities

### New Capabilities
- `open-games-recovery`: llistat de partides obertes a l'inici, recuperació i tancament per part de l'organitzador.

### Modified Capabilities
- `game-lifecycle`: nou requisit de tancament de partida (`finished`) i llistat de partides de l'amfitrió.
- `player-session`: el jugador rep l'avís de partida finalitzada i no pot entrar-hi ni marcar.

## Impact

- Backend: `server/routes/games.js`, `server/db/repositories.js` (consulta per `host_id`), `server/services/game-service.js`.
- Frontend: `public/app.js` (`home()`, `mobileView`, `renderWaiting`, `renderCard`, `screenView`), `public/styles.css`.
- Sense migració: l'estat `finished` ja és vàlid a la BD.
