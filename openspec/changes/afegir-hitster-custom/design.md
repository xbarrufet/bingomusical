# Design

## Context

El projecte ja té `hitster-bso` i `hitster-music`, amb selecció d’entrades abans de reproduir i playback compartit a `game-service`. Les playlists de Spotify ja es poden carregar amb títol, artista, `spotifyId`, URI i durada. També existeix un enriquidor offline de MusicBrainz, però no hi ha encara un client runtime ni una cache de metadades.

Hitster Custom conservarà la playlist dins la partida, però no intentarà enriquir-la completa abans de crear la sala ni durant el lobby.

## Goals / Non-Goals

**Goals:**

- Afegir un tercer tipus de joc independent dels catàlegs BSO i musical curat.
- Preparar candidates just abans de cada ronda, amb possibilitat de saltar-les.
- Fer servir MusicBrainz com a font de verificació de títol, artista, tipus i any més antic.
- Protegir l’API externa amb cache, serialització i backoff.
- Reutilitzar el cicle de vida, preguntes i playback Hitster existents.

**Non-Goals:**

- No importar tota la playlist a `hitster_music_blocks`.
- No garantir una identificació perfecta de totes les reedicions o versions; els casos ambigus es descarten.
- No fer consultes MusicBrainz des del navegador ni exposar el correu de l’administrador als jugadors.
- No canviar el comportament de BSO, Hitster Musical, Bingo, Karaoke o Descobriment.

## Decisions

### Partida basada en una snapshot de playlist

`createGame` carregarà o conservarà la playlist seleccionada i la guardarà com a font de la partida. Hitster Custom usarà els `spotifyId` i les dades bàsiques de Spotify com a candidates, però no crearà un bloc global. Això permet reprendre la sala amb la mateixa llista sense dependre que la playlist hagi canviat a Spotify.

S’escull una snapshot perquè una partida no ha de canviar de conjunt de cançons a mig joc. La alternativa de tornar a llegir Spotify a cada ronda faria el joc dependent de canvis externs i de més peticions.

### Servei de resolució i cache per Spotify ID

S’afegirà un servei de MusicBrainz amb una cache persistent per `spotify_id`. Cada entrada conservarà l’estat (`matched`, `skipped`, `temporary_error`), MBID, títol i artista normalitzats, tipus, any més antic, confiança, indicador de versió i últim error.

La cache serà global per cançó perquè les dades MusicBrainz no depenen de la partida. Les respostes temporals no es convertiran en `skipped` definitiu i tindran una finestra de reintent; les coincidències acceptades no es tornaran a consultar en cada ronda.

### Matching en dues fases

El servei consultarà primer per ISRC quan Spotify el proporcioni i, si no hi ha resultat, per títol + artista. Els candidats es puntuaran amb títol, artista i durada quan estigui disponible. Per acceptar-los caldrà superar un llindar i no tenir senyals d’una versió alternativa.

MusicBrainz serà la font de l’any: es prendrà el menor any vàlid de la gravació original acceptada, no l’any de l’àlbum de Spotify. Si hi ha candidats igualment plausibles o només versions `live`, `remix`, `acoustic`, `edit`, `remaster` o equivalents, el resultat serà ambigu i es saltarà.

### Prepare loop abans de crear la ronda

`startHitsterRound` seleccionarà candidates no utilitzades i invocarà el prepare loop abans de construir `currentRound`:

```text
candidate -> cache/API MusicBrainz -> quality gate -> Spotify playback
    ^              |                    |
    |              v                    v
    +-------- skipped/error <------ create round
```

La candidata només passarà a `used` quan el quality gate s’hagi superat i la reproducció s’hagi pogut iniciar. Una candidata descartada quedarà registrada dins l’estat de la partida per no repetir-la. El loop tindrà un límit de candidats per ronda per evitar que una playlist dolenta provoqui una espera indefinida.

La pregunta i la solució es construiran després del quality gate, perquè els camps requerits depenen de la pregunta i de la dificultat. Una pregunta d’any exigeix any; una pregunta de tipus d’intèrpret exigeix tipus; les preguntes de títol o artista exigeixen la dada textual corresponent.

### Limitador i identificació de MusicBrainz

El client runtime tindrà una cua global per procés amb un interval mínim entre peticions, respecte de `Retry-After` i backoff per `429`, `503` i errors de xarxa. El correu es llegirà del compte de l’administrador que és host de la partida i s’inclourà al `User-Agent` del servidor juntament amb el nom de l’aplicació.

No s’enviarà cap petició des del navegador. Si el correu no està disponible —per exemple, en l’autenticació simple de proves— el prepare no farà cap consulta externa i els tests hauran d’injectar un contacte de prova o simular el client.

### Logging estructurat del prepare

El client i el prepare loop escriuran logs estructurats al servidor per fer visible el comportament real de MusicBrainz. Cada entrada inclourà, quan estigui disponible, `gameId`, `roundId`, `spotifyId`, fase (`cache`, `isrc_search`, `recording_search`, `quality_gate`, `playback`), intent, resultat, MBID, confiança, any escollit, codi HTTP i durada en mil·lisegons.

Els resultats es normalitzaran amb valors com `cache_hit`, `cache_miss`, `matched`, `skipped`, `quota_error`, `temporary_error` i `playback_error`. Els salts inclouran un motiu estable, per exemple `title_mismatch`, `artist_mismatch`, `missing_year`, `low_confidence` o `alternate_version`. No es registraran tokens, secrets ni el correu complet de l’administrador; el `User-Agent` de la petició externa i els logs poden usar una forma redactada o identificador no reversible del contacte.

El logging serà observacional: un error en escriure el log no podrà convertir una coincidència vàlida en un salt ni bloquejar la partida. Els tests podran inspeccionar els esdeveniments capturats sense fer peticions reals a MusicBrainz.

### Preparació anticipada opcional

La primera ronda farà el prepare de manera síncrona i mostrarà un estat de càrrega. Després de completar una ronda, el servidor podrà preparar la següent candidata en segon pla, però aquesta optimització no serà necessària per a la correcció: si la precàrrega no existeix o falla, el prepare loop normal continuarà funcionant.

### Compatibilitat de playback

El playback existent de Hitster es reutilitzarà amb una condició de tipus que inclogui `hitster-custom`. L’offset aleatori es calcularà amb la durada obtinguda de Spotify i el deadline continuarà pausant de manera idempotent. Els tipus de joc no Hitster conservaran les branques actuals.

## Risks / Trade-offs

- [Risc] Una consulta sota demanda pot retardar l’inici de la ronda → Mitigació: cache, limitació de candidates, missatge de preparació i precàrrega opcional.
- [Risc] MusicBrainz pot confondre una reedició o versió → Mitigació: ISRC primer, puntuació, filtres de versions i salt dels casos ambigus.
- [Risc] Un error de quota pot deixar una ronda sense cançó → Mitigació: `Retry-After`, backoff, errors temporals diferenciats i reintent posterior.
- [Risc] El mateix joc pot rebre dues ordres de nova ronda simultànies → Mitigació: bloqueig per partida durant el prepare loop i persistència atòmica de la candidata utilitzada.
- [Risc] El correu de l’administrador no existeix en mode simple → Mitigació: impedir consultes externes reals i cobrir-ho amb mocks en proves.
- [Risc] La cache persistent acumula dades antigues → Mitigació: conservar `checked_at`, permetre expiració/revalidació i no tractar els errors temporals com a definitius.
- [Risc] Els logs poden exposar dades de l’organitzador o fer soroll excessiu → Mitigació: camps estructurats mínims, correu redactat, cap secret i nivells diferenciats per èxit, salt i error.

## Migration Plan

1. Afegir el tipus `hitster-custom` al catàleg i els contractes del wizard.
2. Afegir la taula o repositori de cache MusicBrainz i el servei de consulta limitat.
3. Adaptar la creació de partida i el prepare loop de rondes, mantenint les dades de BSO i Hitster Musical separades.
4. Estendre el playback Hitster i actualitzar les vistes d’estat de preparació i errors.
5. Afegir proves unitàries, HTTP i de regressió, incloent `429`/`503`, versions, any més antic i concurrència.
6. Activar el joc al wizard després de validar que les partides existents continuen funcionant.

Per revertir-ho, es pot retirar `hitster-custom` del catàleg i deixar la cache sense ús; les partides BSO i Hitster Musical no depenen de les seves entrades.
