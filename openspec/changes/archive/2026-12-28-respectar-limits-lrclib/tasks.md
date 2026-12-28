# Tasks

## 1. Client LRCLIB amb limitador

- [x] 1.1 Crear `server/lrclib-client.js` amb `createLrclibClient({ fetchImpl, now, sleep, random, maxPerMinute, minIntervalMs, defaultRetryMs })`, una cua amb prioritat `interactive`/`background` i un únic worker que respecta la separació mínima i la finestra mòbil d'un minut, amb valors per defecte quan `LRCLIB_MAX_PER_MINUTE`/`LRCLIB_MIN_INTERVAL_MS` no són enters positius; verificar amb `scripts/lrclib-client-test.js` (rellotge fals): ràfega de 100 peticions sense més de 60 en cap minut, separació mínima, mai dues peticions en curs i valors invàlids amb els per defecte.
- [x] 1.2 Afegir al client el tractament del 429: lectura de `Retry-After` en segons o data HTTP (o 30 s per defecte, topall de 5 min), jitter de fins al 30 %, pausa global que bloqueja totes les prioritats, i `RateLimitedError(retryAfterMs)`; verificar amb el mateix test: `Retry-After: 10`, data HTTP, sense capçalera, i que una petició d'una altra cançó no s'envia durant la pausa.
- [x] 1.3 Implementar els reintents per prioritat (`interactive` fins a 2 cops després de la pausa; `background` mai dins la mateixa petició) i la prioritat de la cua; verificar amb el test: extracció que s'avança a peticions de precàrrega pendents, reintents esgotats que llancen `RateLimitedError` i precàrrega que s'abandona al primer 429.
- [x] 1.4 Construir el `User-Agent` `BingoMusical/<versió de package.json>` i afegir-hi ` (<contacte>)` només si `LRCLIB_CONTACT` està definit; verificar amb el test que sense contacte no hi ha cap contacte a la capçalera i que amb contacte sí.

## 2. Integració a les lletres

- [x] 2.1 Fer que `server/lyrics.js` (`lrclibRequest`, `fetchLrclib`, `ensureLyrics`) usi el client, amb prioritat `interactive` per defecte i `background` des de la precàrrega, i que un `RateLimitedError` es converteixi en `{ status: 'error', rateLimited: true }` sense desar a la cache ni comptar-se com a no trobada; verificar amb `npm run -s test:lyrics` actualitzat (els tests existents continuen en verd) i un cas nou de 429 que comprova que el resultat no es desa a la cache.
- [x] 2.2 Reescriure `prefetchBatch` perquè processi les cançons una per una, amb lot de 3 i pressupost de temps (8 s per defecte), retornant `done` només amb les cançons resoltes i, si hi ha pausa activa, `rateLimited: true` i `retryAfterMs` sense avançar `done`; verificar amb tests: lot dins del pressupost, pressupost esgotat, 429 durant la precàrrega i lot ja tot a la cache sense cap petició.
- [x] 2.3 Comprovar que `prefetchLyricsFor` de `server/services/game-service.js` i la ruta mantenen el contracte (camps nous opcionals); verificar amb `npm run -s test:all` en verd i un test HTTP de `POST .../lyrics/prefetch` contra el LRCLIB simulat que respon 429.

## 3. Wizard

- [x] 3.1 Fer que el bucle `prefetchLyrics` de `public/app.js` gestioni `rateLimited`: mostrar «Lletres en pausa (LRCLIB)…» amb el temps restant, esperar `retryAfterMs`, continuar des de `done`, cancel·lar-se amb `lyricsRun` i no bloquejar «Inici Partida»; verificar amb un test que extreu el bucle (o amb el LRCLIB simulat lent) i comprovant al navegador que el comptador mostra la pausa i després continua.

## 4. Configuració i documentació

- [x] 4.1 Afegir `LRCLIB_MAX_PER_MINUTE`, `LRCLIB_MIN_INTERVAL_MS` i `LRCLIB_CONTACT` (comentades, amb el valor per defecte) a `.env.example`, a la taula de variables de `docs/tecnic.md` i a la secció de lletres del README amb la recomanació de LRCLIB sobre identificar-se; verificar que cada variable documentada es llegeix al codi (`grep`).
- [x] 4.2 Afegir `lrclib-client` a `npm run test:*` i als conjunts de `scripts/run-tests.js` dels dos modes; verificar amb `npm run test:all` en verd.

## 5. Comprovació final

- [x] 5.1 Simular una precàrrega de 90 cançons contra el LRCLIB simulat amb un rellotge accelerat i comprovar que no es superen 60 peticions en cap finestra d'un minut, que una pausa de 429 al mig es recupera sola i que la lletra d'una cançó extreta durant la precàrrega no espera més d'una petició; verificar amb el test d'integració i amb els resultats registrats al commit.

## Workflow follow-up

- Arxivar abans `afegir-lletres-pantalla-tv` (opcional) perquè `song-lyrics` quedi als specs principals.
- Arxivar aquest change quan estigui implementat i revisat.
