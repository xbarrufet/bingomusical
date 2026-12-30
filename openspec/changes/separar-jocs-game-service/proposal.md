# Proposal

## Why

`server/services/game-service.js` té 986 línies i barreja el cicle de vida comú de les partides amb les regles de cada joc: tota la lògica de Hitster (preguntes, rondes, MusicBrainz, taulell, ~450 línies) hi viu al costat del Bingo i el Descobriment. Cada joc nou l'engreixa, i la guia «Afegir un joc nou» de `docs/tecnic.md` ja diu que les regles pròpies han d'anar en mòduls separats, cosa que avui no es compleix. A més, `karaoke-service.js` importa `GameError` del mateix fitxer, un cicle latent que ho impedeix. Ara que `npm test` i el CI donen xarxa de seguretat, és el moment de separar-ho.

## What Changes

- Extreure `GameError` i `fail` a `server/services/errors.js`, perquè qualsevol mòdul de joc els pugui importar sense dependre de la façana.
- Extreure el que és comú a tots els jocs (avisos de reproducció, comprovacions `assertNotKaraoke`/`assertAcceptsPlayers`, càlcul i validació de la mida de la playlist, sincronització de la reproducció) a un mòdul de suport.
- Crear `server/services/hitster/` amb tres mòduls: `questions.js` (preguntes, respostes esperades i correcció, funcions pures), `rounds.js` (preparar, iniciar, respondre, resoldre, confirmar i tancar rondes) i `game.js` (creació de BSO, musical i Custom, inici de partida, marcatge lliure i resum de colors encertats).
- Crear `server/services/bingo-service.js` (creació, inici i marcatge del cartró) i `server/services/discovery-service.js` (creació del Descobriment), al costat de l'existent `karaoke-service.js`.
- Deixar `game-service.js` com a **façana**: el cicle de vida compartit (entrar, heartbeat, tancar, pausa, represa, dispositiu, revelar, extreure, lletres) i el despatx per tipus de joc, mantenint exactament la mateixa superfície d'exportació perquè les rutes i els tests no canviïn.
- Afegir un test que fixa la llista d'exports de la façana, per detectar si en desapareix cap.
- Actualitzar `docs/tecnic.md` (estructura i guia «Afegir un joc nou»).
- **Cap canvi de comportament, d'API, de rutes ni de Vercel.**

## Capabilities

### New Capabilities
Cap.

### Modified Capabilities
Cap. És una reorganització interna de codi sense efecte observable; per això el canvi declara `skip_specs: true`.

## Impact

- **Codi:** `server/services/game-service.js` es divideix en ~8 fitxers nous; `karaoke-service.js` canvia un `require`. `routes/games.js`, `api.js` i els tests existents continuen important de `game-service.js` sense canvis.
- **Desplegament:** Vercel empaqueta les Functions seguint els `require` estàtics; els mòduls nous s'hi inclouen sols. Es comprova amb la Preview de la PR.
- **Tests:** `npm test` (32 per mode) i el CI han de continuar verds en cada pas; s'hi afegeix un test d'exports.
- **Docs:** `docs/tecnic.md`.
- **Risc:** moviments de codi molt grans; es mitiga fent-los per grups petits, amb els tests en verd entre un i el següent.
