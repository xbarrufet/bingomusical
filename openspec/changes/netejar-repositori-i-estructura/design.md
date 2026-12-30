# Design

## Context

Estat actual verificat al codi (motivació a proposal.md):

- `server/` té 8 mòduls plans de dos dominis: Spotify (`spotify.js`, `spotify-config.js`, `spotify-credentials.js`, `-simple`, `-supabase`, `spotify-secrets.js`) i lletres (`lyrics.js`, `lrclib-client.js`, `playback.js`). `server/services/spotify-service.js` només fa `module.exports = require('../spotify')`.
- Els imports que s'han de tocar són a `server/` (api, http, game, routes, services), a 12 tests de `scripts/` i a `scripts/simple-mode-test.js` (`require.resolve`).
- Cap codi de servidor llegeix `exploratory/` ni `ux-captures/`. Només dos tests carreguen JSON de `exploratory/hister/musicbrainz/`.
- Vercel desplega des de git i empaqueta les Functions per traça estàtica dels `require`. `vercel.json` només afegeix `public/modes/**`. El `Dockerfile` copia `server/` sencer.
- `.DS_Store` ja és a `.gitignore` i no està versionat; l'únic artefacte versionat és un `.pyc`.

## Goals / Non-Goals

**Goals:**
- Una carpeta per domini a `server/`, amb noms que no repeteixin el prefix.
- Cap canvi de comportament; la suite `npm run test:all` ha de quedar igual de verda.
- Repositori sense binaris ni dades que no són de l'app.

**Non-Goals:**
- Dividir `game-service.js`, tocar el frontend, canviar noms d'exports o la lògica (altres canvis).
- Reescriure l'historial de git per reduir la mida del clon.
- Moure `server/game.js`, `playlists.js` ni `state.js`.

## Decisions

1. **`playback.js` va a `server/lyrics/`.** És el rellotge que sincronitza les lletres (vegeu `docs/tecnic.md`) i només l'usen `game.js` i els serveis de joc. Alternativa: carpeta `playback/` pròpia; descartada per un sol fitxer de 44 línies.
2. **`server/services/spotify-service.js` es manté** i només actualitza el `require` a `../spotify/client`. Eliminar-lo és un canvi de disseny que no toca aquest refactor.
3. **Noms sense prefix dins de carpeta** (`spotify/client.js` en lloc de `spotify/spotify.js`). Mantenir `credentials*.js` agrupat com a selector + implementacions, igual que `server/auth/`.
4. **`exploratory/` → `tools/catalog-prep/`, no esborrat.** Els scripts Python i els CSV són la procedència del catàleg Hitster, útils per regenerar-lo. Alternativa: esborrar-los; descartada per no perdre procedència. `tools/` no entra al `Dockerfile` ni a Vercel (que només usa `public`, `api`, `server`).
5. **Fixtures de test a `scripts/fixtures/`**, només els 2 JSON que els tests carreguen, perquè els tests no depenguin de `tools/`.
6. **`ux-captures/` deixa de versionar-se** (`git rm --cached` + `.gitignore`). Alternativa: moure a `docs/`; descartada per pes (28 MB) i perquè són captures de treball. Això és una decisió de producte: si es vol conservar alguna captura, es pot moure a `docs/` abans d'aplicar.
7. **Moviments amb `git mv`** per conservar `git log --follow`, en un commit separat de les edicions d'imports si és possible.

## Risks / Trade-offs

- [Un `require` oblidat només falla en temps d'execució, p. ex. a Vercel] → Cercar amb grep tots els camins antics després de moure, executar `npm run test:all` i `npm run deploy:check`, i provar el handler `api/index.js` localment.
- [Requires condicionals (selectors per mode) que no s'exerceixen en un sol mode] → La suite `all` executa els modes simple i supabase.
- [Branques o PR oberts amb els camins vells donen conflictes] → Aplicar en una finestra sense PR en curs.
- [Treure `ux-captures/` pot sorprendre] → Queda a l'historial i s'avisa a la proposta.
