# Proposal

## Why

Ara una partida només es pot tancar des de la llista de "Partides obertes" de la pantalla d'inici. Qui té la pantalla de control davant (al PC o al mòbil) i vol acabar la partida ha de sortir, tornar a l'inici i tancar-la des d'allà. Cal poder finalitzar-la des del mateix control.

## What Changes

- La pantalla de control de la partida (PC i mòbil) té un botó **Finalitzar partida**.
- Demana confirmació abans d'acabar-la.
- En confirmar, la partida passa a `finished` (reutilitza `POST /api/games/:id/close`), s'atura la música de Spotify i es torna a la pantalla d'inici.
- Si la partida es tanca des d'un altre lloc (llista de l'inici, altre dispositiu), el control ho detecta i surt cap a l'inici amb un avís.
- Jugadors i TV ja veuen "Partida finalitzada" (canvi anterior).

## Capabilities

### New Capabilities
- `game-finalization`: finalització de la partida des de la pantalla de control, amb confirmació, aturada de la música i sortida cap a l'inici.

### Modified Capabilities

## Impact

- Frontend: `public/app.js` (`hostView`: botó, confirmació, redirecció i detecció de `finished` al polling), `public/styles.css` (botó destructiu).
- Backend: `server/routes/games.js` (el `close` pausa Spotify en cas de partida en joc, sense fer fallar el tancament si Spotify no respon).
- Sense canvis de dades ni migració.
