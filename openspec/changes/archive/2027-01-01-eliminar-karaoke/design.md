# Design

## Context

Karaoke és una família de jocs pròpia (`family: 'karaoke'`) amb el seu servei, la seva cua i la seva UI, i deixa rastre als mòduls comuns. Motivació a `proposal.md`.

Punts d'acoblament que cal netejar:

- **Servidor:** `karaoke-service.js` i `db/karaoke-queue*.js` (façana + implementació local + Supabase); l'entrada `karaoke` de `games-catalog.js` (`isKaraoke`, família); `karaokeView` i el camp `karaoke` a `game.js`; les rutes `karaoke/*` i `karaokeActor` a `routes/games.js` (a més de `TV_ACTIONS`); `assertNotKaraoke` a `game-support.js` i `game-service.js`; `extra.karaoke` i els camps `requestedBy`/`requestId` de `drawnItem` a `rounds.js`; `KARAOKE_MAX_QUEUE` a `config.js`; `loadQueue` a `repositories-supabase.js`.
- **Client:** `karaoke.js`, `screen/karaoke-screen.js`, despatx per família a `screen.js`, `mobile.js` i `host.js` (`ADMIN_VIEWS`), botó `#home-karaoke` a `organizer-home.js`, el mode barra i el focus «Reprodueix» de `tv-controls.js`, i el scroll proporcional i la insígnia de `lyrics-zone.js`.
- **Dades:** `karaoke_requests` i les funcions `karaoke_enqueue` i `karaoke_take_next` a Supabase. En local la cua és `game.karaokeQueue` dins del JSON de la partida (taula `games` de SQLite); no hi ha taula pròpia.
- **Spotify:** `karaokeTrack` és un normalitzador de pistes que fan servir `getSpotifyTrack` i `getSpotifyTrackDetails` (Hitster i catàleg BSO); només `searchSpotifyTracks` és exclusiva de Karaoke.

## Goals / Non-Goals

**Goals:**
- Que no quedi cap referència a Karaoke al codi, als tests, a la BD ni a les specs (excepte l'historial de migracions i els changes arxivats).
- Que cap partida antiga de Karaoke es llegeixi com una altra família.

**Non-Goals:**
- Canviar el model de rondes o el mode de lletra de Hitster: són els changes següents (`unificar-revelado-rondas`, `afegir-lletra-hitster`).
- Simplificar més enllà de treure el que era de Karaoke (per exemple, `syncPlayback` i `lyricsMode` no es toquen, encara que s'hi veuran oportunitats de neteja després).

## Decisions

**1. Purgar les sessions de Karaoke guardades en lloc de deixar-les orfes.** `familyOf` i `configForGame` cauen a `bingo` per a un `gameType` desconegut: una sessió antiga es llegiria com un Bingo sense cartrons ni playlist i petaria. Per tant:
- Supabase: la migració esborra `games where game_type = 'karaoke'` (les taules filles, com `participants` i `tv_sessions`, tenen `on delete cascade`) i després la taula i les funcions.
- SQLite local: `purgeGames` afegeix `OR json_extract(data, '$.gameType') = 'karaoke'`, de manera que s'esborren en arrencar, com ja passa amb les partides acabades.
*Alternativa descartada:* deixar-les i fer que les llegeixi el codi com a «partida finalitzada». Mantindria una branca per a un joc que ja no existeix.

**2. Una sola migració, amb l'ordre `delete` de partides → `drop function` → `drop table`.** Les funcions depenen del tipus de fila de la taula, així que cauen primer. Es fa amb `if exists` perquè sigui idempotent. Migració nova (p. ex. `202701010002_drop_karaoke.sql`); la `202612280002_karaoke_requests.sql` no es toca, perquè les migracions ja aplicades són història.

**3. Reanomenar `karaokeTrack` a `normalizeTrack`** (i no esborrar-lo). És codi compartit amb Hitster; el canvi és només de nom. `searchSpotifyTracks` sí que s'esborra, amb l'endpoint de cerca.

**4. Esborrar la rama `karaoke` i no deixar-la com a codi mort.** `GET /karaoke/search` i `POST /karaoke/*` desapareixen del router: una petició a aquestes rutes cau al 404 general, sense gestió específica. `POST /api/games` amb `gameType: 'karaoke'` ja dóna 400 «Joc desconegut» quan `getGame` retorna `null`.

**5. Les classes CSS de Karaoke s'esborren amb el seu JS.** Es cerquen per prefix (`karaoke`, `is-karaoke`, `screen-lyrics.is-plain` només en el context karaoke) i es deixa intacta la regla de lletra sense temps no karaoke (`is-plain`), que Bingo i Descobriment fan servir.

**6. Els specs de la capability `admin-game-console` canvien via delta, però el seu `Purpose` no.** Un delta no pot modificar el Purpose d'una spec existent; es corregeix directament a `openspec/specs/admin-game-console/spec.md` en arxivar (tasca explícita).

## Risks / Trade-offs

- **[Pèrdua de dades irreversible a producció]** → La migració esborra les cues i les sessions de Karaoke. Decisió explícita de l'usuari. Es documenta al missatge de la PR i es recomana una còpia de `karaoke_requests` abans de desplegar si es vol conservar l'historial.
- **[Ordre de desplegament]** Si la migració s'aplica abans que el codi nou, el codi antic fallaria en crear o carregar Karaoke. → Es desplega primer el codi (ja no el fa servir ningú) i després es corre la migració; el codi nou no depèn de la taula.
- **[Reanomenar `karaokeTrack` trenca un consumidor que no he trobat]** → `git grep karaokeTrack` a la tasca, i `spotify-track-lookup-test` i `external-logging-test` cobreixen `getSpotifyTrack`.
- **[Service workers amb la llista d'assets antiga]** `player-sw.js` i `admin-sw.js` precarreguen `/js/karaoke.js`; un SW antic en cache fallaria al instal·lar-se si falta un asset. → Treure l'asset de la llista i pujar la versió de la cache perquè els clients refresquin.
- **[Tests compartits que perden cobertura]** `local-persistence-test`, `rounds-test` i `game-events-logging-test` tenien casos de Karaoke que també exercitaven codi comú (persistència, `drawnItem`). → Es reescriuen amb un joc no Karaoke en lloc d'esborrar-los.

## Migration Plan

1. Desplegar el codi sense Karaoke (l'API ja rebutja `karaoke`).
2. Aplicar `supabase/migrations/202701010002_drop_karaoke.sql` a Supabase.
3. En mode local, la purga de partides karaoke passa sola en arrencar el servidor.
4. Rollback: el codi és recuperable amb git; les dades de `karaoke_requests` no. Per això, si es vol poder tornar enrere, cal fer el `pg_dump` de la taula abans del pas 2.
