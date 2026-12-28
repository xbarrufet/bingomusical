# Design

## Context

Veure `proposal.md` (motiu) i `specs/lyrics-rate-limiting/spec.md` (comportament). Estat actual de `server/lyrics.js`:

- `lrclibRequest` fa un `fetch` directe amb un `User-Agent` fix (`BingoMusical/1.0`) i tracta qualsevol resposta no `ok` com un error genèric (`LRCLIB ha respost 429`).
- `fetchLrclib` fa fins a 2 peticions per cançó (`/api/get` amb durada i, si no, `/api/search`).
- `ensureLyrics` no llança: un error es retorna com `{ status: 'error' }` i no es desa a la cache.
- `prefetchBatch` processa 5 cançons amb `Promise.all`; el client (`prefetchLyrics` a `public/app.js`) crida `POST .../lyrics/prefetch` en bucle fins que `done >= total`.
- L'extracció (`drawSong`) i la TV (`lyricsPayload`) també passen per `ensureLyrics`.
- Els tests injecten `fetchImpl` i fan servir un servidor LRCLIB simulat (`LRCLIB_BASE_URL`).

Límits de LRCLIB (documentació oficial, aproximats i sense garantia): ~90 peticions/min per IP per a clients identificats; es demana enviar-les en seqüència amb 200–500 ms entre elles, respectar `Retry-After` i afegir jitter; ignorar-lo pot acabar en un ban temporal.

## Goals / Non-Goals

**Goals:**
- No superar els límits de LRCLIB ni en la precàrrega d'una playlist de 90 cançons ni amb diverses partides alhora.
- Que la lletra de la cançó que sona no quedi darrere de la precàrrega.
- Que el sistema es recuperi sol d'un 429 i ho comuniqui a l'organitzador.
- Poder provar-ho sense esperar temps real.

**Non-Goals:**
- Registrar l'app a LRCLIB (`Lrclib-Api-Key`/`Lrclib-App-Id`) per a límits més alts.
- Treure la precàrrega o fer-la opcional (opció 1 acordada).
- Canviar la cache ni el model de dades.
- Un limitador compartit entre processos: el límit de LRCLIB és per IP de sortida i el servidor és un sol procés.

## Decisions

### 1. Un client LRCLIB amb limitador, creat per una fàbrica

`server/lrclib-client.js` exporta `createLrclibClient({ fetchImpl, now, sleep, maxPerMinute, minIntervalMs, defaultRetryMs, random })` i una instància per defecte configurada amb l'entorn. `lyrics.js` deixa de fer `fetch` directament i usa `client.get(path, params, { priority })`. Els tests creen clients amb un rellotge fals (`now`/`sleep` injectats) i comproven el ritme sense esperar.

**Alternativa descartada:** `setTimeout` escampats a `lyrics.js`. Barreja la política de ritme amb la lògica de lletres i no es pot provar amb temps simulat.

### 2. Cua amb dues prioritats i un sol «worker»

Una cua `interactive` (extracció i TV) i una `background` (precàrrega); un únic bucle consumeix primer la d'`interactive`. Això dona, per construcció, no-concurrència i que la lletra que sona només espera, com a molt, la petició en curs (spec «Prioritat»). La cua no té límit: la mida màxima és la d'una playlist (≤ 90 cançons).

Abans de cada petició el worker espera el més gran de: la separació mínima des de l'última petició, el moment en què la finestra mòbil permet una altra petició (es guarden les marques de temps del darrer minut) i el final de la pausa global.

### 3. Valors per defecte

`LRCLIB_MAX_PER_MINUTE=60` (per sota dels ~90 de LRCLIB, per deixar marge si hi ha més d'un procés o altres clients a la mateixa IP) i `LRCLIB_MIN_INTERVAL_MS=300` (dins de la franja de 200–500 ms recomanada). Amb 60/min una playlist de 90 cançons, d'1 a 2 peticions cada una, triga entre 1,5 i 3 minuts a precarregar-se; la barra de progrés ja existent ho mostra i no bloqueja l'inici. Valors no vàlids cauen als per defecte.

### 4. Pausa global davant un 429

Un 429 fixa `pausedUntil = now + retryAfter * (1 + random * 0.3)`. `Retry-After` pot ser un enter de segons o una data HTTP; si no hi és o no es pot interpretar, 30 s. El worker no envia res fins a `pausedUntil` per a cap prioritat. Es limita l'espera a un màxim raonable (5 minuts) per no deixar el sistema aturat per un valor absurd.

### 5. Reintents segons la prioritat

- `interactive`: després de la pausa es reintenta la mateixa petició, fins a 2 vegades; si s'esgoten es llança un `RateLimitedError`, que `ensureLyrics` converteix en `{ status: 'error', rateLimited: true }` sense desar a la cache.
- `background`: la petició no espera ni es reintenta dins la mateixa resposta HTTP; el client llança `RateLimitedError(retryAfterMs)` i `prefetchBatch` talla el lot i el retorna amb `rateLimited: true` i `retryAfterMs`. La repetició la fa el client del wizard. Així una resposta HTTP no queda penjada durant desenes de segons (rellevant també per al límit de 10 s de les Functions de Vercel al mode supabase).

### 6. `prefetchBatch` seqüencial amb pressupost

Es processen les cançons una per una i, abans de cada una, es comprova el pressupost (`LRCLIB_PREFETCH_BUDGET_MS`, 8000 per defecte, intern i no documentat com a opció pública) i si hi ha pausa activa. `done` només inclou les cançons realment resoltes. La mida del lot passa de 5 a 3 (menys feina perduda si es talla). El comptador de temps estimat del wizard (`tookMs`/`fetched`) continua funcionant.

### 7. Wizard

El bucle `prefetchLyrics` de `public/app.js`, si rep `rateLimited`, mostra «Lletres en pausa (LRCLIB)…» amb el temps restant, espera `retryAfterMs` i continua des de `done`. L'espera es cancel·la amb el mateix `lyricsRun` que ja evita bucles duplicats. No toca el botó «Inici Partida».

### 8. `User-Agent`

`BingoMusical/<versió de package.json>` i, si hi ha `LRCLIB_CONTACT`, ` (<contacte>)`. Per defecte no hi ha contacte: el repo és privat/autoallotjat i el nom o el correu de qui l'opera no ha de sortir cap a un tercer sense que ho decideixi ell. Es documenta a `.env.example` i al README amb la recomanació de LRCLIB.

## Risks / Trade-offs

- [60/min fa la precàrrega més lenta que ara] → És el preu de no ser bloquejat; es compensa amb la cache (només la primera vegada) i amb el fet que la lletra de la cançó que sona té prioritat.
- [Limitador en memòria per procés] → Amb diversos processos a la mateixa IP el límit efectiu es compartiria; el marge 60 vs 90 ho cobreix i es pot baixar per variable.
- [Mode supabase sense estat compartit entre Functions de Vercel] → Cada instància té el seu limitador; en Vercel la IP de sortida és compartida i no controlada. Es documenta com a limitació; el marge i el 429 gestionat limiten el risc.
- [El client espera massa si `Retry-After` és gran] → Topall de 5 minuts a la pausa; el wizard no bloqueja l'inici.
- [Canvi de la mida del lot i del contracte de resposta] → Només s'afegeixen camps opcionals (`rateLimited`, `retryAfterMs`); `done`, `total`, `found`, `missing`, `pending`, `fetched` i `tookMs` es mantenen.

## Migration Plan

Sense dades ni desplegament especial. S'implementa el client amb tests de temps simulat, després s'hi enganxa `lyrics.js`, després el wizard i la documentació. Reversió: `git revert`.

## Open Questions

- Si cal exposar una forma d'inspeccionar l'estat del limitador (per depurar). No afecta specs ni tasques; es pot decidir en implementar.
