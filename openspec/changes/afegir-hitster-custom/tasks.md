# Tasks

## 1. Tipus de joc i selecció de playlist

- [x] 1.1 Afegir `hitster-custom` al catàleg de jocs amb dificultat, durada i límits de playlist sense rang; verificar defaults, validació i que BSO/Hitster Musical mantenen la configuració actual.
- [x] 1.2 Actualitzar la creació de partides perquè Hitster Custom validi i congeli una playlist de Spotify amb almenys una cançó; verificar sala `lobby`, `gameType`, snapshot i rebuig de playlist absent o buida.
- [x] 1.3 Actualitzar el wizard per mostrar Hitster Custom, carregar playlists sense filtre de mida i enviar la configuració correcta; verificar canvi de joc, tornar enrere, reobertura del lobby i regressió de BSO.
- [x] 1.4 Afegir a la selecció de playlist l’avís que MusicBrainz és un servei gratuït, que es consultarà abans de reproduir i que s’utilitzarà el correu de l’administrador; verificar que l’avís només apareix per Hitster Custom.

## 2. Client i cache de MusicBrainz

- [x] 2.1 Implementar el client runtime de MusicBrainz amb `User-Agent` de l’aplicació i correu de l’administrador, consulta JSON per ISRC i fallback per títol/artista; verificar URLs, camps i absència de consulta quan falta el correu.
- [x] 2.2 Crear la cache de metadades per `spotify_id` amb estats de coincidència, error temporal i descartament, incloent confiança, MBID, any més antic i motiu; verificar cache hit i reintent d’errors temporals.
- [x] 2.3 Implementar el limitador global, `Retry-After`, backoff i límit de reintents davant `429`, `503` i errors de xarxa; verificar que les peticions no es disparen en ràfega i que un error temporal no es converteix en descartament definitiu.
- [x] 2.4 Implementar el quality gate de títol, artista, tipus, any i versions alternatives, incloent l’elecció del menor any vàlid; verificar ISRC preferent, coincidències amb versions, reedicions i casos ambigus.
- [x] 2.5 Afegir logging estructurat del client i el prepare loop amb fases, resultat, confiança, temps, codi HTTP i motiu de salt, redactant el correu i excloent secrets; verificar `cache_hit`, `cache_miss`, match, skip, quota i errors temporals.

## 3. Preparació i mecànica de ronda

- [x] 3.1 Afegir l’estat de candidates utilitzades i descartades a Hitster Custom i un bloqueig per partida durant el prepare loop; verificar que una candidata no es repeteix ni amb ordres simultànies.
- [x] 3.2 Adaptar l’inici de ronda per provar candidates fins al límit configurat, crear `currentRound` només després del quality gate i reproduir la pista vàlida; verificar preparació correcta, salt automàtic, playlist esgotada i error sense ronda.
- [x] 3.3 Fer que la pregunta i la solució exigeixin les dades necessàries segons color i dificultat, incloent any més antic i artista/títol; verificar Basic i Expert amb una prova de domini per color.
- [x] 3.4 Mostrar als estats Admin, TV i player que la ronda s’està preparant o que no hi ha cap cançó vàlida, sense exposar metadades incompletes als jugadors; verificar protecció de la solució i continuïtat del flux normal.
- [x] 3.5 Estendre l’offset aleatori i la pausa idempotent al deadline a `hitster-custom`; verificar reproducció curta/llarga, error de pausa i que Bingo, Karaoke, Descobriment, BSO i Hitster Musical no canvien.

## 4. Integració i regressió

- [x] 4.1 Afegir una prova HTTP completa de Hitster Custom amb playlist, sala, jugador, ronda preparada, salt d’una candidata invàlida, reproducció, resposta, revelació i finalització; verificar el flux en mode simple.
- [x] 4.2 Afegir proves de MusicBrainz amb cache, correu al `User-Agent`, quota `429`/`503`, `Retry-After`, versions i selecció de l’any més antic; verificar que no es fan consultes reals durant els tests.
- [x] 4.3 Verificar els logs de MusicBrainz en una prova de prepare complet, incloent correlació amb `gameId`/`roundId`, durada, motius de descartament i absència de tokens, secrets i correu complet.
- [x] 4.4 Executar les proves existents de Hitster BSO, Hitster Musical, playback, wizard, Spotify i persistència; verificar que totes les regressions queden resoltes.
- [x] 4.5 Executar `openspec validate "afegir-hitster-custom" --strict` i revisar que totes les especificacions, escenaris i tasques siguin vàlids abans d’aplicar el canvi.
