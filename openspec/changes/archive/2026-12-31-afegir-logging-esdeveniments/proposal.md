# Proposal

## Why

El logging actual serveix per desenvolupar, no per diagnosticar: només hi ha un `console.log` d'arrencada i uns `console.info` de Spotify i MusicBrainz, amb formats diferents. No es registren els esdeveniments de negoci (login, partides, jugadors, cançons, rondes) ni les peticions. El `catch` de `server/http.js` converteix qualsevol excepció, també els bugs interns, en un `400` sense deixar rastre, i diversos `catch {}` buits amaguen fallades de Spotify. Quan alguna cosa falla en una partida real no hi ha manera de reconstruir què ha passat.

## What Changes

- Un logger propi, sense dependències, que escriu una línia per esdeveniment a **stdout**, amb `ts`, `level`, `event` i camps estructurats. Nivells `debug/info/warn/error` governats per `LOG_LEVEL`; en `NODE_ENV=test` el nivell per defecte és `silent`.
- Format JSON en producció (Vercel) i format llegible en local.
- Redacció automàtica de secrets: mai s'escriuen contrasenyes, `joinToken`, tokens de Spotify, `Authorization`, `x-tv-secret`, claus ni emails.
- Un `requestId` per petició, un log d'accés (mètode, ruta sense querystring, estat, durada) i correlació amb `gameId`/`playerId` als esdeveniments.
- El `catch` de `server/http.js` deixa de ser mut: els errors de programació (`TypeError`, `ReferenceError`, `RangeError`…) responen `500` amb un missatge genèric i es registren amb stack. Els errors amb `status` i els `Error` plans amb missatge per a l'usuari (p. ex. els de Spotify) conserven el `400` actual i el seu text, però ara es registren.
- Els `catch {}` buits (tancament de partida, metadades Hitster, pausa al deadline) passen a registrar un `warn`.
- Esdeveniments de domini: auth (registre, login ok/fallit/bloquejat, logout), partida (creada, iniciada, pausada, represa, tancada), jugador (s'apunta, reconnecta, nom duplicat, token invàlid), cartró generat, cançó extreta i revelada, Hitster (ronda preparada/fallada/revelada, resposta, validació, confirmació, deadline), Karaoke (demanada, cancel·lada, reproduïda), TV (vinculada, acció rebutjada), canvi de playlist i de dispositiu.
- Errors, reintents i `429` de Spotify, LRCLIB, MusicBrainz i TMDB.
- Els `console.info`/`warn` existents es migren al logger; el detall de Spotify passa a `debug`.
- Test que verifica el format, els nivells i que no es filtra cap secret.

## Capabilities

### New Capabilities
- `application-logging`: logger estructurat, nivells, formats, redacció de secrets, log de peticions amb `requestId` i registre dels errors no esperats.
- `domain-event-logging`: catàleg d'esdeveniments de negoci i d'integracions externes que el sistema ha de registrar, i els camps que porta cadascun.

### Modified Capabilities
- `platform-delivery`: els errors de programació de l'API responen `500` amb missatge genèric en lloc de `400` amb el missatge intern.

## Impact

- Codi nou: `server/logger.js`.
- Codi modificat: `server/http.js`, `server/api.js`, `server.js`, `server/auth/local-auth.js`, `server/auth/supabase-auth.js`, `server/routes/*.js`, `server/services/*.js` i `server/services/hitster/*.js`, `server/spotify/client.js`, `server/lyrics/lrclib-client.js`, `server/services/musicbrainz-service.js`, `server/services/tmdb-service.js`.
- Configuració: `LOG_LEVEL` (i opcionalment `LOG_FORMAT`) a `.env.example`.
- Tests: un script nou a `scripts/` i el seu `npm run test:*`. Els tests existents que capturen `console.info` (`musicbrainz-service-test.js`) s'han d'adaptar.
- Sense canvis a la BD, a l'API pública ni al frontend. Sense noves dependències.
