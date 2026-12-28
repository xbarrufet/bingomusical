# Proposal

## Why

LRCLIB no té quota diària, però limita les peticions per minut i per IP (uns 90/min per a clients identificats, valor aproximat i sense garantia) i demana enviar-les de manera seqüencial, respectar `Retry-After` en un 429 i identificar el client; ignorar el `Retry-After` pot acabar en un ban temporal. El codi actual no ho fa: la precàrrega de lletres demana 5 cançons en paral·lel, cada una fa 1 o 2 peticions, i una playlist de 90 cançons pot superar el límit en pocs segons. Un 429 es tracta com un error qualsevol, sense pausa ni reintent, i el client segueix demanant. El `User-Agent` és `BingoMusical/1.0`, sense versió real ni contacte.

## What Changes

- Un **limitador de ritme únic** per a totes les peticions a LRCLIB: finestra mòbil d'un màxim de peticions per minut (per defecte 60, per sota del límit) i una separació mínima entre peticions.
- **Tractament del 429**: es respecta `Retry-After` (segons o data HTTP) amb una variació aleatòria de fins al 30 %, s'atura tota la cua mentre dura la pausa i es reintenta un nombre limitat de cops. Un 429 que no es resol no es desa a la cache ni es confon amb «sense lletra».
- **Prioritat**: les peticions de l'extracció d'una cançó (i de la lletra que demana la TV) passen per davant de la precàrrega.
- **Precàrrega seqüencial amb pressupost de temps**: en lloc de `Promise.all`, les cançons del lot es processen una per una, i el lot torna al client quan s'acaba o quan esgota el pressupost de temps. Si LRCLIB limita, la resposta inclou `rateLimited` i `retryAfterMs`, i el wizard espera i ho indica a l'organitzador.
- **`User-Agent`** amb nom i versió reals de l'aplicació i, opcionalment, un contacte (URL o correu) definit per l'operador a `LRCLIB_CONTACT`. Per defecte no s'envia cap dada personal.
- Variables d'entorn noves i opcionals: `LRCLIB_MAX_PER_MINUTE`, `LRCLIB_MIN_INTERVAL_MS`, `LRCLIB_CONTACT`.

La precàrrega es manté (opció 1 de la discussió); no s'elimina ni es fa opcional.

## Capabilities

### New Capabilities
- `lyrics-rate-limiting`: com el sistema consulta LRCLIB sense superar-ne els límits: identificació del client, ritme de peticions, tractament del 429, prioritat de l'extracció sobre la precàrrega i comportament de la precàrrega quan LRCLIB limita.

### Modified Capabilities
Cap. Els requisits de `song-lyrics` (cerca, cache, precàrrega per lots) viuen en el change encara no arxivat `afegir-lletres-pantalla-tv` i no són a `openspec/specs/`; aquest change no els reescriu: hi afegeix comportament en una capacitat pròpia i els camps nous de la resposta de la precàrrega són additius.

## Impact

- Codi: `server/lyrics.js` (client LRCLIB, limitador, `prefetchBatch`), `server/services/game-service.js` (`prefetchLyricsFor`, sense canvi de contracte), `public/app.js` (bucle de precàrrega del wizard: espera i missatge), `scripts/lyrics-test.js` i un test nou.
- Configuració: tres variables opcionals a `.env.example` i a `docs/tecnic.md`; la secció de lletres del README.
- Sense canvis de base de dades, de dependències ni de contracte de l'API existent (només camps nous opcionals a la resposta de `POST /api/games/:id/lyrics/prefetch`).
- Funciona igual en mode simple i en mode supabase; el limitador és en memòria i per procés (com el límit per IP de LRCLIB, que és per IP de sortida).
- Relació amb altres changes: convé arxivar abans `afegir-lletres-pantalla-tv` per tenir `song-lyrics` als specs principals; no és un requisit per implementar aquest.
- Fora d'abast: registrar l'app a LRCLIB per obtenir límits més alts (`Lrclib-Api-Key`), canviar la cache, treure la precàrrega.
