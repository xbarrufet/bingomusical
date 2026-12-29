# Spec Delta

## Purpose

Permet jugar a Hitster amb qualsevol playlist de Spotify de l’organitzador, resolent les metadades de cada cançó just abans de reproduir-la i descartant automàticament les coincidències que no siguin prou fiables.

## ADDED Requirements

### Requirement: Creació de Hitster Custom amb playlist
Hitster Custom SHALL crear una sala amb una playlist de Spotify seleccionada per l’organitzador i SHALL conservar aquesta font dins la partida sense convertir-la en un bloc de catàleg global.

#### Scenario: Playlist seleccionada
- **WHEN** l’organitzador confirma una playlist vàlida per a Hitster Custom
- **THEN** es crea una sala `lobby` amb `gameType: hitster-custom` i la playlist associada

#### Scenario: Playlist invàlida
- **WHEN** l’organitzador intenta crear Hitster Custom sense una playlist vàlida
- **THEN** la sala no es crea i el sistema retorna un error explicatiu

### Requirement: Preparació just-in-time de la cançó
Abans de crear una ronda Hitster Custom, el sistema SHALL preparar una cançó candidata i SHALL crear la ronda només quan la seva informació de MusicBrainz i la reproducció de Spotify siguin vàlides.

#### Scenario: Preparació correcta
- **WHEN** la candidata té una coincidència MusicBrainz fiable i es pot reproduir a Spotify
- **THEN** es crea la ronda, es mostra la pregunta i comença la reproducció

#### Scenario: Preparació sense coincidència
- **WHEN** la candidata no té una coincidència MusicBrainz prou fiable
- **THEN** no es crea cap ronda amb aquella cançó i el sistema prova una altra candidata

### Requirement: Criteri de coincidència fiable
Una cançó SHALL ser apta quan el títol i l’artista coincideixen amb confiança suficient, no està identificada com una versió alternativa ambigua i disposa de les dades necessàries per a la pregunta de la ronda.

#### Scenario: Versió alternativa
- **WHEN** la millor coincidència és un remix, una versió live, acústica, editada o remasteritzada i no es pot identificar l’original
- **THEN** la cançó es descarta i es prova la següent

#### Scenario: Dades insuficients per a la pregunta
- **WHEN** la pregunta requereix l’any, la dècada o el tipus d’intèrpret i aquesta dada no és fiable
- **THEN** la cançó no és apta per a aquella ronda i es prova la següent

### Requirement: Any de publicació més antic
Quan una coincidència MusicBrainz és acceptada, el sistema SHALL utilitzar sempre el menor any de publicació vàlid associat a la gravació original acceptada.

#### Scenario: Reedició posterior
- **WHEN** MusicBrainz retorna una gravació amb una publicació original i reedicions posteriors
- **THEN** la solució de la ronda utilitza l’any més antic i no l’any de la reedició

#### Scenario: Any no determinable
- **WHEN** no es pot determinar cap any de publicació vàlid
- **THEN** la cançó es descarta per a les preguntes que depenen de l’any

### Requirement: No repetir cançons ni versions
Hitster Custom SHALL tractar el `spotify_id` com la identitat de la cançó dins la partida i SHALL impedir que una cançó ja utilitzada o descartada torni a ser candidata.

#### Scenario: Cançó repetida a la playlist
- **WHEN** el mateix `spotify_id` apareix més d’una vegada a la playlist
- **THEN** només es pot utilitzar una vegada durant la partida

#### Scenario: Candidata descartada
- **WHEN** una candidata és descartada durant el `prepare`
- **THEN** queda marcada com a descartada i no es torna a provar en rondes posteriors

### Requirement: Cache de MusicBrainz
El sistema SHALL reutilitzar les dades de MusicBrainz guardades per `spotify_id` i SHALL conservar l’estat de la resolució, la confiança, l’any més antic i el motiu de descartament quan n’hi hagi.

#### Scenario: Cache vàlida
- **WHEN** es prepara una cançó que ja té una resolució MusicBrainz vàlida a la cache
- **THEN** el sistema no fa una nova consulta externa abans de reproduir-la

#### Scenario: Cache fallida temporalment
- **WHEN** una consulta anterior va fallar per un error temporal o de quota
- **THEN** la cache permet reintentar-la més endavant sense tractar-la com una coincidència definitiva

### Requirement: Control de quota de MusicBrainz
Les consultes a MusicBrainz SHALL respectar un limitador global, els intervals indicats per `Retry-After` i un backoff per errors temporals, sense bloquejar permanentment la partida per una resposta `429` o `503`.

#### Scenario: Quota temporal
- **WHEN** MusicBrainz respon `429` o `503`
- **THEN** el sistema espera segons la política de reintent i mostra que la cançó encara s’està preparant o que no està disponible temporalment

#### Scenario: Massa candidates fallides
- **WHEN** s’arriba al límit de candidates provades per a una ronda sense cap candidata apta
- **THEN** la ronda no es crea i l’organitzador rep un missatge que no hi ha cap cançó preparada

### Requirement: Identificació de les peticions
Les consultes a MusicBrainz SHALL identificar l’aplicació i utilitzar el correu de l’administrador autenticat com a contacte tècnic, sense exposar-lo als jugadors.

#### Scenario: Administrador autenticat
- **WHEN** Hitster Custom consulta MusicBrainz durant una partida
- **THEN** la petició inclou el correu de l’administrador de la sala com a contacte

#### Scenario: Correu no disponible
- **WHEN** no es pot obtenir el correu de l’administrador autenticat
- **THEN** el sistema no inicia una consulta externa i informa que no es pot preparar la cançó

### Requirement: Logging del prepare de MusicBrainz
El sistema SHALL escriure logs estructurats del prepare de MusicBrainz amb la partida, la cançó, la fase, el resultat, la confiança, la durada i el motiu del descartament quan n’hi hagi, sense registrar tokens ni el correu complet de l’administrador.

#### Scenario: Coincidència acceptada
- **WHEN** una candidata supera el quality gate
- **THEN** el log indica la fase de MusicBrainz, `spotify_id`, resultat acceptat, MBID, any seleccionat, confiança i temps de resposta

#### Scenario: Candidata descartada
- **WHEN** una candidata no supera el quality gate o és una versió ambigua
- **THEN** el log indica el resultat descartat i el motiu concret sense exposar dades sensibles

#### Scenario: Cache o quota
- **WHEN** el prepare utilitza la cache o rep un error `429`, `503` o de xarxa
- **THEN** el log diferencia `cache_hit`, `cache_miss`, quota o error temporal i inclou l’intent i el temps d’espera aplicat
