# Design

## Context

Veure proposal.md (Why). Estat actual rellevant:

- `lyricsMode(game)` retorna `off` per a `hitster-bso` i `hitster-hits` ([server/lyrics/lyrics.js](server/lyrics/lyrics.js)); per als altres jocs llegeix `config.lyrics`.
- `lyricsPayload` i `GET /api/games/:id/lyrics` ja llegeixen la ronda actual (`currentRound`, `isRevealed`), així que funcionen amb rondes Hitster.
- Les rondes Hitster ja inicien `game.playback` ([server/services/hitster/rounds.js](server/services/hitster/rounds.js)) i la sincronització amb Spotify (`syncPlayback`) només s'omet perquè `lyricsMode` és `off`.
- `publicGame` no emet `drawn` per a Hitster (`drawnItems` retorna `[]`); sí emet `revealed` (`isRevealed(currentRound)`) i `hitster.round` amb `status`, `solution`, `number`.
- Aquest change assumeix `unificar-api-rondes`: la vista pública exposa `round` (amb `number` i `status`) igual per a tots els jocs, i `createLyricsZone` ja decideix amb `round`. Només l'adaptador de Bingo munta la zona de lletra; el de Hitster pinta `hitster-tv-info` a la franja inferior.
- El token de control de la TV es limita a `pause`, `resume`, `reveal`, `draw` i l'ajust de la lletra.

## Goals / Non-Goals

**Goals:**
- Reutilitzar la zona de lletra i el servidor existents a Hitster, sense duplicar la lògica de sincronització.
- Mode fix `after-reveal` a Hitster, decidit només al servidor.
- Swap de panells a BSO com a estat de vista local de la TV.

**Non-Goals:**
- Camp `lyrics` configurable a Hitster ni casella al wizard.
- Precàrrega de lletres al wizard de Hitster.
- Cap acció nova al servidor ni canvi al token de control.
- Swap a Hits, Bingo o Descobriment.

## Decisions

**1. `lyricsMode` retorna `after-reveal` per a Hitster, sense llegir config.**
Els Hitster no tenen camp `lyrics`; retornar un valor fix evita migrar partides i afegir camps al catàleg. Alternativa: afegir `lyrics` als defaults de Hitster, descartada perquè el mode `always` faria spoiler i `off` no s'ha demanat.

**2. La zona de lletra es munta també a Hitster, sense canvis de contracte.**
Amb `round` comú, `createLyricsZone` serveix tal qual per a Hitster: la clau de refresc és `<round.number>:<round.status>`. Només cal muntar-la a l'adaptador de Hitster. Alternativa: adaptar `lyrics-zone` a `hitster.round`, descartada perquè `unificar-api-rondes` elimina aquest camp.

**3. Un sol contenidor, dos panells.**
A Hitster, la franja inferior conté el panell d'informació (`hitster-tv-info`) i el de lletra (`screen-lyrics`); un d'ells és visible. A Hits, la lletra substitueix la informació quan n'hi ha. A BSO, un estat local `view: 'info' | 'lyrics'` decideix quin es veu; el botó és visible en revelar i inactiu si no hi ha lletra. Es reinicia a `info` en cada ronda nova i quan no hi ha lletra.

**4. El swap és estat del client.**
No passa pel servidor ni pel token: cada TV (pública o vinculada) té el seu propi estat. Conseqüència acceptada: dues pantalles obertes poden mostrar panells diferents.

**5. El botó de swap viu a la barra de controls de la TV vinculada.**
`tv-controls.js` ja gestiona la barra amagable i la navegació amb el comandament; el swap s'hi afegeix com un control més, visible només a BSO, ronda revelada i lletra disponible. La pantalla pública sense controls no l'ofereix; allà es veu el panell per defecte.

**6. El rellotge de reproducció s'aprofita tal qual.**
Com que el mode deixa de ser `off`, `syncPlayback` ja corregeix el temps amb Spotify i `data.playback` ja arriba a la TV. L'ajust de ± 0,5 s es mostra si `lyricsSynced` és cert; no cal cap canvi a `tv-controls` per a això, ja que `config.lyrics` és `undefined` a Hitster i no `off`.

**7. Clau `spotify:<id>` a `song_lyrics` per a totes les cançons amb id de Spotify.**
Bingo i Descobriment també carreguen playlists de Spotify (amb `spotifyId`), i el catàleg BSO és una llista tancada amb `spotify_id`; però l'script Python no coneix l'artista que Spotify retorna en partida, així que una clau `artista|títol` no coincidiria. `lyricsKey` usa `spotify:<id>` quan la cançó té `spotifyId` i només cau a `artista|títol` sense id (playlists locals de prova). Les entrades antigues amb clau per artista i títol queden sense ús (l'app encara no és en producció). Els registres amb clau de Spotify no caduquen, ni les `not_found` (una partitura instrumental no s'ha de tornar a buscar); les de clau per artista i títol continuen caducant als 7 dies. Per tornar a cercar les sense lletra, l'script té `--retry-missing`. Alternativa: columnes noves a `hitster_soundtracks`, descartada perquè exigeix migració i duplica la cache.

**8. Script `backfill_lyrics.py` al mateix estil que `backfill_poster_paths.py`.**
Llegeix les BSO actives de Supabase, obté artista i durada de Spotify amb client-credentials (`SPOTIFY_CLIENT_ID` i `SPOTIFY_CLIENT_SECRET` de `config.env`), cerca a LRCLIB amb els mateixos criteris que el servidor (títol net, títol idèntic, durada propera) i escriu a `song_lyrics`. Simulacre per defecte, `--apply` per escriure, sense tornar a buscar les ja trobades. Les coincidències dubtoses s'informen i no s'escriuen.

**9. Alta guiada: cerca de lletra en segon pla.**
En desar una entrada BSO nova, el servidor llança `ensureLyrics` sense esperar-lo i sense propagar errors; si LRCLIB falla, la lletra es carrega en revelar la ronda, com ara.

**10. Revisió manual a Settings en lloc de `--audit` i `--mark-doubtful`.**
L'script no escriu les dubtoses, de manera que a Settings surten com a «pendents»; les lletres trobades es poden revisar allà mateix amb la vista prèvia. La llista de BSO demana l'estat a `song_lyrics` per a les claus `spotify:<id>` de les entrades mostrades (una sola consulta, sense TTL). Els registres manuals es desen amb `source: 'manual'` perquè es distingeixin dels de l'script.

**11. Endpoints per entrada, només per a organitzador.**
`GET /api/hitster/soundtracks/:id/lyrics` (estat i vista prèvia), `GET .../lyrics/search?track=&artist=` (candidats de LRCLIB pel mateix client amb limitador i prioritat alta), `PUT .../lyrics` (desa un candidat triat pel seu id de LRCLIB, o marca sense lletra) i `DELETE .../lyrics` (esborra el registre). Desar un candidat torna a llegir-lo de LRCLIB per id en lloc de fiar-se del que envia el client.

## Risks / Trade-offs

- [La lletra es descarrega en revelar, sense precàrrega] → La primera petició pot trigar; el panell d'informació es mostra mentrestant, i la lletra s'hi afegeix en arribar.
- [Cançons de BSO amb poca cobertura a LRCLIB] → Sense lletra, el swap no s'ofereix i la vista queda com abans.
- [Swap local, no sincronitzat entre pantalles] → Acceptat; evita ampliar el token.
- [Si `round` és `null` (preparant/fallida)] → La zona de lletra no la demana.
- [Spotify client-credentials no disponible a la màquina de l'script] → L'script s'atura amb un missatge clar; el servidor continua cercant en revelar.
- [La cerca manual consumeix quota de LRCLIB] → Es fa amb el client amb limitador ja existent i només quan l'organitzador ho demana.
- [Lletra equivocada en una cançó amb títol repetit] → El simulacre l'ensenya abans d'escriure, i s'exigeix títol idèntic i durada propera.
- [El camp `config.lyrics` absent a Hitster] → Revisar tots els llocs que fan `config.lyrics !== 'off'` per assegurar que `undefined` no els activa per error (p. ex. `tv-controls.js`); protegir-los amb `lyricsMode` o amb la disponibilitat real de lletra.

## Migration Plan

Sense migració de dades. Desplegament directe; per tornar enrere, restaurar `off` a `lyricsMode` per a Hitster.
