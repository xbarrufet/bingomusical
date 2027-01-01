# Proposal

## Why

Karaoke és l'únic «joc» que no comparteix model amb la resta: no té playlist, cartrons ni rondes pròpies, té una cua de peticions amb taula pròpia a Supabase (`karaoke_requests` i dues funcions SQL), una consola d'administració, una pantalla de TV i una vista de jugador pròpies, i condicionals a quasi tots els mòduls compartits (`assertNotKaraoke`, `extra.karaoke`, mode «barra» als controls de TV, scroll de lletra sense temps, lletra forçada a `always`). Cada refactor comú (`unificar-rounds`, `unificar-pantalla-tv`) ha hagut de deixar-lo «tal com està». Es decideix eliminar-lo per simplificar la base abans d'unificar el revelat de les rondes i d'afegir la lletra a Hitster.

## What Changes

- **BREAKING:** s'elimina la funcionalitat Karaoke sencera: creació de sessions (`gameType: 'karaoke'`), cua de peticions, cerca de cançons a Spotify, «Reprodueix», consola d'administració, pantalla de TV, vista de jugador i botó «Karaoke» de la portada.
- **BREAKING (API):** desapareixen `GET /api/games/:id/karaoke/search`, `POST .../karaoke/request`, `.../karaoke/cancel` i `.../karaoke/play`, i el camp `karaoke` de la vista pública de la partida. `POST /api/games` rebutja `gameType: 'karaoke'`.
- **BREAKING (dades):** nova migració de Supabase que elimina la taula `karaoke_requests` i les funcions `karaoke_enqueue` i `karaoke_take_next`. És irreversible per a les dades que hi hagi a producció. En mode local la cua viu dins del JSON de la partida (`game.karaokeQueue`), així que no hi ha cap taula de SQLite per eliminar.
- Les sessions de Karaoke ja guardades (`game_type = 'karaoke'`) s'esborren a la mateixa migració de Supabase, perquè no es puguin reprendre; a SQLite local es purguen en arrencar el servidor (vegeu `design.md`).
- Es treu el codi específic de Karaoke dels mòduls compartits: la branca `extra.karaoke` de `rounds.js`, l'entrada `karaoke` del catàleg, `assertNotKaraoke`, `KARAOKE_MAX_QUEUE`, el mode barra i el focus «Reprodueix» de `tv-controls.js`, el scroll proporcional de lletra sense temps i la insígnia «lletra sense sincronitzar» de `lyrics-zone.js`, i `searchSpotifyTracks`.
- `karaokeTrack` de `server/spotify/client.js` es reanomena (és el normalitzador de pistes que també usa Hitster); no canvia de comportament.
- S'eliminen els tests específics (`karaoke-test`, `karaoke-tv-logging-test`), els fragments de karaoke dels tests compartits i el script `test:karaoke`.
- S'actualitzen `README.md`, `docs/funcional.md` i `docs/tecnic.md`.
- **Fora d'abast** (altres changes, en aquest ordre): `renombrar-custom-a-hits`, `unificar-revelado-rondas` i `afegir-lletra-hitster`. No es toca el model de rondes ni el mode de lletra de Hitster.

## Capabilities

### New Capabilities

Cap.

### Modified Capabilities

- `karaoke-queue`: s'eliminen tots els requisits (spec retirada).
- `karaoke-session`: s'eliminen tots els requisits (spec retirada).
- `karaoke-song-search`: s'eliminen tots els requisits (spec retirada).
- `tv-lyrics-display`: s'eliminen el scroll automàtic de lletra sense temps i la lletra sempre visible de Karaoke.
- `game-lifecycle`: s'eliminen el tipus `karaoke` del catàleg i les vistes per audiència de Karaoke.
- `home-screen`: s'elimina el botó «Karaoke» de la portada.
- `player-join-flow`: s'elimina la pantalla de Karaoke del jugador.
- `smarttv-control`: s'elimina el control de Karaoke des de la TV; el requisit d'iniciar la sala ja no menciona Karaoke.
- `admin-game-console`: la consola deixa de cobrir Karaoke (propòsit, marc comú, acció principal i controls específics).
- `domain-event-logging`: s'eliminen els esdeveniments `karaoke.*`.
- `playback-device`: la reproducció al dispositiu triat ja no esmenta Karaoke.
- `hitster-bso-playback`: l'aïllament per tipus de joc ja no esmenta Karaoke.
- `operating-modes`: les dades persistides a SQLite ja no inclouen la cua de Karaoke.

## Impact

- Backend: esborrats `server/services/karaoke-service.js` i `server/db/karaoke-queue*.js`; canvis a `server/games-catalog.js`, `server/game.js`, `server/rounds.js`, `server/routes/games.js`, `server/services/game-service.js`, `server/services/game-support.js`, `server/db/repositories-supabase.js`, `server/db/sqlite.js`, `server/config.js` i `server/spotify/client.js`.
- Frontend: esborrats `public/js/karaoke.js` i `public/js/screen/karaoke-screen.js`; canvis a `screen.js`, `tv-controls.js`, `lyrics-zone.js`, `host.js`, `organizer-home.js`, `core/games.js`, `player/mobile.js`, els service workers (llista d'assets) i els CSS.
- Base de dades: migració nova a `supabase/migrations/` (destructiva). La migració `202612280002_karaoke_requests.sql` es manté a l'historial.
- Tests: `scripts/karaoke-test.js` i `scripts/karaoke-tv-logging-test.js` esborrats; ajustos a `hitster-screen-test`, `admin-console-test`, `game-events-logging-test`, `local-persistence-test`, `rounds-test`, `sqlite-store-test`, `spotify-track-lookup-test` i `check-supabase.js`.
- Specs: tres specs retirades i deltes a deu més (vegeu Capabilities).
