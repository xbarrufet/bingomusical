# Design

## Context

Veure proposal.md per a la motivació. Estat actual:

- No hi ha cap logger. Hi ha un `console.log` a `server.js`, un helper `log()` local a `musicbrainz-service.js` (JSON amb prefix `[musicbrainz]`) i uns `console.info`/`warn` a `spotify/client.js`.
- `server/http.js` envolta tota la petició en un `try/catch` que respon `400` amb `error.message` i no registra res. Els serveis de Spotify llencen `Error` plans amb missatges pensats per a l'usuari («Obre Spotify en un dispositiu actiu…», «La playlist ha de tenir entre…») que el client mostra tal qual gràcies a aquest `400`.
- Les rutes de jocs capturen `GameError` (amb `status`) a `routes/games.js`; les d'auth i Spotify tenen els seus propis `catch` amb `error.status || 400/500`.
- El mateix codi corre com a servidor Node (`server.js`) i com a funció de Vercel (`api/index.js` → `handleHttpRequest`). Vercel indexa stdout, així que JSON per línia és el format adequat. No es pot escriure a fitxer.
- Els tests s'executen amb `NODE_ENV=test` i no han de ser sorollosos.

## Goals / Non-Goals

**Goals:**
- Un únic punt d'escriptura de logs amb format, nivells i redacció coherents.
- Poder seguir una partida de principi a fi filtrant per `gameId`, i una petició per `requestId`.
- Que cap error desaparegui sense deixar rastre.
- Zero dependències noves i canvi mínim de comportament visible.

**Non-Goals:**
- Escriure logs a fitxer, rotació, o enviar-los a un servei extern (de moment només stdout).
- Mètriques, traces distribuïdes o alertes.
- Registrar l'activitat del frontend.
- Canviar els missatges d'error que veu l'usuari.
- Registrar correus; es registren ids i, per als jugadors, el nom.

## Decisions

**1. Logger propi (`server/logger.js`) en lloc de `pino` o `winston`.**
L'app és petita, sense build i el volum baix; el logger necessari són uns 80 línies: nivells, JSON/pretty, redacció i `child(fields)`. Evita una dependència i el seu pes a Vercel. Alternativa: `pino`, que ofereix redacció i rendiment de sèrie; es descarta ara, però l'API (`log.info(event, fields)`, `log.child({...})`) és la mateixa, així que migrar-hi després és trivial.

**2. Una sola funció d'API: `log.<level>(event, fields)`.**
`event` és un identificador estable en minúscules amb punts (`game.created`), no una frase. Els camps van en un objecte pla. Això permet filtrar i fer cerques sense parsejar text. Els missatges per a humans queden al camp `message` quan fa falta.

**3. Format segons entorn, amb `LOG_FORMAT` per forçar-lo.**
JSON si `NODE_ENV=production` o `VERCEL` està definit; llegible (una línia amb hora, nivell, event i `clau=valor`) en cas contrari. Alternativa: sempre JSON; es descarta perquè en desenvolupament és il·legible.

**4. Redacció per nom de camp, recursiva, i neteja dels errors.**
Una llista de noms (`password`, `joinToken`, `token`, `accessToken`, `refreshToken`, `authorization`, `secret`, `x-tv-secret`, `apiKey`, `clientSecret`, `email`…) comparats sense distingir majúscules; el valor passa a `[redacted]` a qualsevol profunditat, amb límit de profunditat i protecció contra cicles. Els errors es serialitzen com a `{ name, message, stack }` i el `message` també es passa per un filtre que elimina patrons de token (`Bearer …`, `access_token=…`). Alternativa: llista blanca de camps; més segura però obliga a tocar el logger a cada esdeveniment nou. Es tria la llista negra més proves, i el logger mai rep l'objecte `req` sencer.

**5. `requestId` amb `AsyncLocalStorage`.**
`handleHttpRequest` genera un `requestId` i executa la petició dins d'un context; el logger l'afegeix sol a cada línia. Així els serveis no han de rebre'l per paràmetre. És a `node:async_hooks`, sense dependències i compatible amb Vercel. El `gameId` no s'hi posa al context: cada esdeveniment el passa explícitament, perquè hi ha esdeveniments sense petició (el tick de Hitster).

**6. Log d'accés al `res.on('finish')`.**
Un únic `http.request` per petició amb mètode, ruta, estat i durada. La ruta es normalitza sense querystring. Les rutes d'API de polling (`GET /api/games/:id`, `heartbeat`, `/api/tv/*`) són molt freqüents: es registren a `debug` si l'estat és 2xx, perquè no ofeguin els esdeveniments de negoci; les estàtiques, a `debug`; 4xx a `warn`; 5xx a `error`. Alternativa: mostreig; més complex i menys predictible.

**7. `catch` de `http.js`: classificar, no unificar.**
El criteri:
- `error.status` definit → respon amb aquest estat i missatge; `warn`, sense stack.
- `TypeError`, `ReferenceError`, `RangeError`, `EvalError`, `URIError` → `500` amb `{ error: "Error intern", requestId }`; `error` amb stack.
- `SyntaxError` del `JSON.parse` → es converteix a `400` «JSON invàlid» amb `status` a `body()`.
- Qualsevol altre `Error` pla → `400` amb el seu missatge, com ara; `warn` amb stack.
Això conserva els missatges d'usuari de Spotify i no obliga a reescriure cada `throw`. Alternativa: tot a `500`; es descarta perquè trenca missatges visibles. Alternativa: marcar cada error d'usuari amb una classe nova; és la millor evolució, però és un refactor gran i queda fora d'aquest canvi.

**8. Esdeveniments als serveis, no a les rutes.**
`game-service`, `bingo-service`, `hitster/*`, `karaoke-service` i `local-auth` són on passa el fet de negoci, i s'hi arriba també des d'accions de TV. Les rutes només registren el que només elles saben (`tv.action_rejected`, `tv.paired`). Cada servei crea un `child` amb `gameId` i `gameType` per no repetir-los. L'origen (`organizer`/`tv`) s'obté de `organizer.viaTv`, que ja existeix.

**9. Només es registra al punt d'acció correcte.**
`player.joined` només si el jugador és nou; `player.reconnected` si ja existia; `card.generated` a `createCard`'s crides, no dins de `createCard`, per conèixer l'origen. Aquesta decisió evita duplicats pel `heartbeat` i la sincronització de la vista.

**10. Els `catch {}` buits registren `warn` i mantenen el comportament.**
Només s'afegeix el log; no es canvia què passa després de l'error.

**11. Dades personals.**
Es registra `playerName`, perquè el domini el mostra a tots els jugadors, i ids d'usuari i d'organitzador. No es registren correus ni `musicbrainzContact`. El nom d'usuari de login local sí es registra als events d'auth, perquè és l'identificador de compte i és necessari per diagnosticar bloquejos; en mode Supabase s'usa només l'id.

## Risks / Trade-offs

- [Fuga d'un secret per un camp nou] → Test que passa un objecte amb tots els noms de la llista i amb errors que porten tokens, i comprova que cap valor surt; revisió dels camps nous a cada esdeveniment.
- [Volum de logs pel polling] → Les peticions repetitives 2xx van a `debug`; el nivell per defecte és `info`.
- [Cost de redactar a cada línia] → Només es recorren els objectes dels camps, amb límit de profunditat; el volum és baix.
- [Un `Error` pla que en realitat és un bug quedarà com a `400`] → Es registra a `warn` amb stack, així és visible; migrar-los a errors tipats queda com a seguiment.
- [Canviar `400` a `500` en bugs interns pot afectar un client que els tractava] → El frontend ja mostra `error`; el nou missatge és genèric i el cos porta `requestId` per consultar el log.
- [`musicbrainz-service-test.js` captura `console.info`] → S'adapta perquè llegeixi del logger; es manté el contracte comprovat.
- [Ordre dels logs en funcions serverless de Vercel] → Cada línia porta `ts`; no es depèn de l'ordre.

## Migration Plan

1. Afegir el logger i el log de peticions; res més canvia visiblement.
2. Substituir el `catch` de `http.js` i els `console.*` existents.
3. Afegir els esdeveniments per àrees (auth, partida, jugadors, Hitster, Karaoke, TV, integracions).
4. Documentar `LOG_LEVEL` i `LOG_FORMAT` a `.env.example` i a `docs/tecnic.md`.

Retrocés: el canvi no toca dades ni contractes; es pot revertir el commit. En una emergència, `LOG_LEVEL=silent` els apaga sense redesplegar codi.
