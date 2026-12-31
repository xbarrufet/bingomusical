# Tasks

## 1. Logger base

- [x] 1.1 Crear `server/logger.js` amb `debug/info/warn/error`, `child(fields)`, nivells via `LOG_LEVEL` (per defecte `info`, `silent` en `NODE_ENV=test`, valor invàlid → per defecte) i format JSON o llegible segons l'entorn i `LOG_FORMAT`. Verificar amb `scripts/logger-test.js`: una línia JSON vàlida amb `ts`, `level` i `event`; descart per nivell; format forçat.
- [x] 1.2 Afegir la redacció recursiva de secrets (llista de noms sense distingir majúscules, profunditat limitada, cicles) i la serialització d'errors amb filtre de patrons de token al missatge. Verificar al mateix test: cap valor sensible surt, ni a primer nivell, ni imbricat, ni dins d'un `Error`.
- [x] 1.3 Afegir el context de petició amb `AsyncLocalStorage` perquè cada línia dins d'una petició porti `requestId`. Verificar al test que dues peticions concurrents no barregen `requestId`.
- [x] 1.4 Documentar `LOG_LEVEL` i `LOG_FORMAT` a `.env.example` i a `docs/tecnic.md`, i comprovar que `scripts/logger-test.js` el recull el glob de `npm run test:local` (i el de `test:supabase-mode`) que usa el CI. Verificar que `npm run test:local` el llista i passa, i que el mínim de tests del CI (`ci.yml`) segueix sent coherent.

## 2. Peticions i errors HTTP

- [x] 2.1 A `server/http.js`, generar `requestId`, executar la petició dins del context i registrar `http.request` al `finish` amb mètode, ruta sense querystring, estat i durada; `debug` per a estàtics, polling 2xx i `heartbeat`, `warn` per a 4xx, `error` per a 5xx. Verificar amb un test HTTP que l'esdeveniment surt amb els camps i sense querystring.
- [x] 2.2 Reescriure el `catch` de `http.js` amb la classificació del disseny: `status` → mateix estat i `warn`; `TypeError`/`ReferenceError`/`RangeError`/`EvalError`/`URIError` → `500` `{ error: "Error intern", requestId }` i `error` amb stack; `Error` pla → `400` amb el missatge actual i `warn`. Fer que `body()` a `server/response.js` llenci `status: 400` en JSON invàlid. Verificar amb un test que un `TypeError` injectat respon `500` genèric, que un `Error` pla conserva `400` i el seu text, i que el JSON invàlid segueix responent `400`.
- [x] 2.3 Afegir el log a `GameError`/rutes que responen amb 4xx pròpies perquè quedin cobertes per `http.request`, i registrar `warn` als `catch` de `routes/auth.js`, `routes/spotify.js`, `routes/spotify-credentials.js`, `routes/hitster-soundtracks.js` i `routes/hitster-music.js` que avui responen sense deixar rastre. Verificar que un error 500 d'aquestes rutes surt als logs amb stack.
- [x] 2.4 Afegir `log.info('server.started', { port, mode })` a `server.js` i mantenir el banner `console.log` «Bingo Musical disponible…», perquè els tests que arrenquen el servidor com a procés fill l'esperen per stdout. Verificar arrencant el servidor i veient les dues línies.

## 3. Auth

- [x] 3.1 A `server/auth/local-auth.js` registrar `auth.register`, `auth.login`, `auth.login_failed`, `auth.login_blocked` i `auth.logout` amb `userId`, nom d'usuari i IP, sense contrasenya. Verificar amb un test que els esdeveniments surten i que la contrasenya no apareix a cap línia.
- [x] 3.2 A `server/auth/supabase-auth.js` registrar `auth.token_rejected` quan Supabase rebutja el token, sense el token. A `requireOrganizer` (ambdós mòduls) registrar `warn` en 401 i 403 amb `gameId` i `organizerId`. Verificar amb un test de 401/403 que s'emet l'esdeveniment.

## 4. Partides, jugadors i cançons

- [x] 4.1 Registrar `game.created` a `createBingoGame`, `createHitsterGame`, `createHitsterCustomGame`, `createDiscoveryGame` i `createKaraokeGame` amb `gameType`, `organizerId`, `songCount` i jugadors preconfigurats. Verificar amb un test que crear una partida de cada tipus emet l'esdeveniment.
- [x] 4.2 Registrar `game.started`, `game.paused`, `game.resumed`, `game.closed`, `game.playlist_changed` i `game.device_changed` a `game-service` i `bingo-service`, amb l'origen `organizer`/`tv`, i `card.generated` (origen `start` o `late_join`) a `startBingoGame`, `startHitsterGame` i `joinGame`. Verificar amb un test del cicle complet d'una partida.
- [x] 4.3 A `joinGame` registrar `player.joined` només per a jugadors nous, `player.reconnected` per als que tornen i `player.join_rejected` amb motiu `name_taken`, `game_full`, `invalid_token` o `unknown_player`, sense el token. Verificar amb el test de late-join i nom duplicat que cada cas emet el seu esdeveniment, i que `heartbeat` no en genera.
- [x] 4.4 Registrar `song.drawn`, `song.revealed` i `song.play_failed` a `drawSong` i `revealSong`. Verificar amb un test amb Spotify simulat.
- [x] 4.5 Registrar `warn` als `catch {}` buits de `closeGame` (pausa de Spotify), `loadHitsterTrackMetadata` i `pauseHitsterAtDeadline`, sense canviar el flux. Verificar que els tests existents segueixen passant i que cada cas emet el `warn`.

## 5. Hitster, Karaoke i TV

- [x] 5.1 A `hitster/rounds.js` registrar `hitster.round_prepared` (amb durada), `hitster.round_failed`, `hitster.answer`, `hitster.answer_validated`, `hitster.round_deadline`, `hitster.round_revealed` i `hitster.round_confirmed`; a `hitster/custom-review.js`, `hitster.data_edited` i `hitster.data_confirmed`. Verificar amb els tests de rondes existents ampliats per comprovar els esdeveniments.
- [x] 5.2 A `karaoke-service.js` registrar `karaoke.requested`, `karaoke.cancelled` i `karaoke.played`. Verificar amb el test de Karaoke.
- [x] 5.3 A `routes/games.js` i `routes/tv.js` registrar `tv.paired`, `tv.pair_failed` i `tv.action_rejected` (amb `action` i sense `x-tv-secret`). Verificar amb el test de SmartTV que cada cas emet el seu esdeveniment.

## 6. Integracions externes

- [x] 6.1 Migrar `console.info`/`warn` de `server/spotify/client.js` al logger a nivell `debug`, i afegir `external.error` i `external.rate_limited` per a Spotify. Verificar que `LOG_LEVEL=debug` mostra el detall de play i seek, i que amb `info` no surt, sense tokens.
- [x] 6.2 Substituir el helper `log()` de `musicbrainz-service.js` pel logger i adaptar `scripts/musicbrainz-service-test.js` perquè llegeixi els esdeveniments del logger. Verificar que `node scripts/musicbrainz-service-test.js` segueix passant amb les mateixes comprovacions.
- [x] 6.3 Afegir `external.error` i `external.rate_limited` a `lyrics/lrclib-client.js` i `services/tmdb-service.js`, i registrar-hi els reintents. Verificar amb els tests de LRCLIB i TMDB que un `429` i un error emeten l'esdeveniment, sense la clau de TMDB.

## 7. Verificació global

- [x] 7.1 Executar tota la bateria de tests amb el nivell per defecte de test i comprovar que no s'escriu cap línia de log; després executar una partida completa amb `LOG_LEVEL=debug` i comprovar que cada esdeveniment del catàleg de l'spec apareix amb `gameId`. Verificar amb `grep` que cap línia conté contrasenyes, `joinToken`, tokens ni `x-tv-secret`.
- [x] 7.2 Executar `openspec validate afegir-logging-esdeveniments --strict` i `npm run lint`. Verificar que ambdós passen.
