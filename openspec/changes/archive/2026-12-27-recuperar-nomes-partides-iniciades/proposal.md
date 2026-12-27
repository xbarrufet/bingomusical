# Proposal

## Why

El llistat de partides obertes inclou partides en `lobby`, és a dir, sales creades però mai iniciades (quan l'organitzador prem "Nova Partida" es crea la sala al moment). A l'inici apareixen com si fossin partides en curs. Només té sentit recuperar una partida que ja ha començat.

## What Changes

- El llistat de partides obertes mostra **només partides iniciades** (`status: playing`); les sales en `lobby` deixen d'aparèixer.
- **Recuperar** porta sempre a la pantalla de control de la partida; ja no hi ha la branca cap a la preparació.
- `GET /api/games` retorna només partides en `playing`.
- Tancar continua disponible per a les partides del llistat.
- Una sala en `lobby` no es pot recuperar des de l'inici.

## Capabilities

### New Capabilities

### Modified Capabilities
- `open-games-recovery`: el llistat només inclou partides iniciades i recuperar porta sempre al control.
- `game-lifecycle`: `GET /api/games` retorna només les partides en `playing` de l'amfitrió.

## Impact

- Backend: `server/db/repositories.js` (`listOpenGames`: filtrar per `playing`).
- Frontend: `public/app.js` (`home()`: recuperar sempre a `?admin=`).
- Tests: `scripts/finished-game-test.js` o un test nou del llistat.
- Sense canvis de dades ni migració.
