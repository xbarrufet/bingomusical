# Proposal

## Why

L'organitzador (PC) obre una finestra emergent amb la pantalla TV en crear la partida i té un botó «Obrir pantalla». Serveix per fer *mirror* del PC quan no hi ha Smart TV, però el resultat és el mateix que obrir `/smarttv` i vincular-la amb «Vincular TV». Hi ha dues maneres de fer el mateix, una amb `window.open` automàtic (que els navegadors bloquegen) i una de vinculació. Es vol una sola via, amb la comoditat d'un clic: un botó que llença una pestanya SmartTV ja vinculada.

## What Changes

- **BREAKING (UX)**: eliminar `openTvScreen` (`window.open` de `/?screen=<id>`) i l'obertura automàtica de la finestra en crear una partida (wizard) i una sessió de Karaoke (`startKaraoke`).
- Substituir els botons «Obrir pantalla» per **«Llençar SmartTV»** (només Admin PC) a les mateixes vistes: wizard pas 3, Bingo/Descobriment, Hitster i Karaoke.
- «Llençar SmartTV» obre `/smarttv?autopair=1` en una pestanya nova dins del clic i la vincula automàticament a la partida actual: la pestanya envia el seu codi de vinculació a l'opener amb `postMessage` i l'opener l'envia a l'endpoint de vinculació existent.
- Amb `autopair`, la pestanya guarda la sessió TV a `sessionStorage` (no a `localStorage`), per no reutilitzar ni trepitjar la vinculació d'una altra TV al mateix navegador.
- Si no hi ha opener o falla, queda el flux normal: codi a pantalla i «Vincular TV» manual (que es manté).
- Es manté la ruta pública `/?screen=<id>`.
- Sense canvis de backend, API ni dades.
- Actualitzar `docs/funcional.md` i `docs/tecnic.md`.

## Capabilities

### New Capabilities

### Modified Capabilities
- `admin-player-entrypoints`: la pantalla TV ja no s'obre automàticament; el panell ofereix «Llençar SmartTV» (en lloc d'«Obrir pantalla») i manté «Vincular TV».
- `smarttv-control`: nou requisit d'autovinculació quan `/smarttv?autopair=1` s'obre des del panell.
- `karaoke-session`: en crear la sessió no s'obre cap finestra; la consola ofereix «Llençar SmartTV» i «Vincular TV».

## Impact

- `public/app.js` (`openTvScreen`, wizard, vistes d'admin, `smartTvView`, `pairTvDialog`), `public/karaoke.js` (`startKaraoke`, vista admin).
- Specs: `admin-player-entrypoints`, `smarttv-control`, `karaoke-session`. Docs: `docs/funcional.md`, `docs/tecnic.md`.
- Tests: cap prova referencia «Obrir pantalla»; `smarttv-test` cobreix la vinculació al servidor. No hi ha infraestructura de proves de navegador, així que `autopair` es verifica manualment.
