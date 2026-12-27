# Design

## Context
`hostView` (`public/app.js`) serveix el control tant a `/` com a `/admin/mobile`; `adminUrl()` ja resol l'arrel segons l'entrada. Ja existeix `POST /api/games/:id/close` (només amfitrió, passa a `finished`), i jugador i TV ja gestionen `finished`. El control fa polling cada segon amb `GET /api/games/:id`, que per a `finished` torna 200 amb `status: finished`.

## Decisions
- **Sense endpoint nou**: el botó crida `close`.
- **Botó**: a `host-actions` de `hostView`, estil destructiu, al costat de "Nova partida". Com és la mateixa vista, funciona a PC i mòbil; a mòbil cal que càpiga a `host-actions` (ja té `flex-wrap`).
- **Confirmació**: `confirm()` natiu, com a la llista d'oberts.
- **Sortida**: després de `close` correcte, aturar el polling i `location.href = adminUrl()`.
- **Detecció externa**: al polling, si `status === 'finished'`, aturar-lo, `alert('Partida finalitzada')` i redirigir a l'inici. Evita que el control quedi "viu" sobre una partida tancada.
- **Spotify**: `close` fa `pauseSpotify(organizer.id)` només si la partida era `playing`, dins un `try/catch` que ignora l'error. Assumpció: pausar és el comportament esperat en "finalitzar".
- **Abast**: només la pantalla de control de la partida (`hostView`). La sala de preparació (`setupView`) no canvia: les sales en `lobby` ja no es recuperen.

## Risks
- `confirm()` pot ser poc visible en PWA mòbil; es considera acceptable i coherent amb la resta.
- El polling d'1 s retarda uns instants la detecció d'un tancament extern.
