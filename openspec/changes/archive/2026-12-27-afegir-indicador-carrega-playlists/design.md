# Design

## Context

El flux té dues espera consecutives: a la pantalla principal `createLobby` fa `POST /api/games` i després `location.href` navega a `?setup=<id>`; allà `setupView` carrega `GET /api/games/:id` i `GET /api/spotify/playlists` (lent, ve de Spotify) abans de renderitzar. Entre els dos passos no hi ha cap feedback. Veure proposal.md.

## Goals / Non-Goals

**Goals:**
- Feedback visible durant tot el flux, sense buits visuals.
- Cap canvi de backend.

**Non-Goals:**
- Barra de progrés real o skeletons de la llista.
- Caché de les playlists al servidor.

## Decisions

- **Helper `showLoading(text)` / `hideLoading()` a `app.js`**: afegeix/retira un `<div class="loading-overlay" role="status" aria-live="polite">` amb spinner CSS i text. Alternativa: modal per vista; descartada per duplicar codi.
- **Overlay a `createLobby`** abans del `POST`, retirat al `catch`. Com que `location.href` carrega una pàgina nova, l'overlay desapareix amb la navegació.
- **Overlay a `setupView`** des de l'inici fins que s'ha fet `app.innerHTML`, amb `try/finally`. Això cobreix l'interval de la nova pàgina; hi pot haver un parpelleig mínim durant la càrrega del document, acceptable.
- **Botó `home-action` desactivat** mentre dura la creació per evitar partides duplicades.
- **Mòbil**: `isAdminMobile` reutilitza `createLobby` i `setupView` (només canvia que no s'obre la finestra de pantalla), de manera que l'overlay s'aplica sense codi específic. L'estil ha de ser responsive: `inset: 0`, `display: grid; place-items: center`, text amb `max-width` i padding que respecti `env(safe-area-inset-*)`, i ajustos dins el `@media (max-width:760px)` existent. La viewport ja té `width=device-width`.
- Estils a `styles.css` amb `position: fixed; inset: 0`, fons semitransparent i `z-index` per sobre de la top bar.

## Risks / Trade-offs

- [Parpelleig entre navegacions] → Acceptat; es podria evitar amb un flag a `sessionStorage` si molesta.
- [Overlay que no es retira si hi ha excepció] → `try/finally` i retirada explícita al `catch`.
- El requisit "Canvi de playlist" de `game-lifecycle` ja no coincideix amb el flux actual (la selecció és només al client); queda fora d'aquest canvi.
