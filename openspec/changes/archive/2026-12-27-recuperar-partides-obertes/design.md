# Design

## Context
Les partides ja es persisteixen (Supabase o memòria) amb `host_id` a `groups`. Falta una consulta per amfitrió, un tancament i la gestió de l'estat `finished` (ja vàlid a la BD) als clients.

## Decisions
- **Tancar = `status: 'finished'`**, no esborrar. No cal migració i es conserven dades per a un futur historial.
- **`GET /api/games`**: nou `listOpenGames(hostId)` a `repositories.js`; a Supabase, `groups` per `host_id` + `games` amb `status != finished`, i recompte de `participants` i `draws`; en memòria, filtre del `Map`. Retorna un resum (no `publicGame`) per no exposar cartrons.
- **Recuperar** és navegació pura: `?setup=<id>` si `lobby`, `?admin=<id>` si `playing`. Cap endpoint nou.
- **Guarda `finished`**: helper al router de partides que respon 409 a les accions d'organitzador, `join` i `mark` sobre partides `finished`. `GET ?view=` continua responent 200 amb `status: finished` perquè els clients puguin mostrar el missatge.
- **Clients**: jugador (`renderWaiting`, `renderCard`, `mobileView`) i TV (`screenView`) detecten `status === 'finished'`, aturen el polling i mostren "Partida finalitzada". L'admin que obre una partida tancada rep l'error de la guarda.
- **Ruta**: `GET /api/games` conviu amb `POST /api/games` (parts.length === 2); cal tractar-lo abans de `findGame`.

## Risks
- Partides abandonades sense tancar s'acumulen al llistat; fora d'abast (neteja automàtica futura).
- El jugador veu l'avís en el proper poll (≈1,5 s), no instantàniament.
