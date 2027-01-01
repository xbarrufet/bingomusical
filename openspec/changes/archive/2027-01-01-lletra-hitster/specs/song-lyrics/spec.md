## ADDED Requirements

### Requirement: Clau de la lletra per id de Spotify
La lletra d'una cançó SHALL identificar-se a `song_lyrics` per l'identificador de Spotify de la cançó (clau `spotify:<id>`) i no per artista i títol, de manera que una lletra precarregada es trobi independentment de com s'escrigui l'artista. Només una cançó sense identificador de Spotify (playlist local) s'identifica per artista i títol.

#### Scenario: Lletra precarregada
- **WHEN** es revela una ronda de Hitster la cançó de la qual ja té lletra a `song_lyrics` amb la seva clau de Spotify
- **THEN** la TV mostra la lletra sense cap petició a LRCLIB

#### Scenario: Cançó sense registre
- **WHEN** es revela una ronda de Hitster la cançó de la qual no té registre amb clau de Spotify
- **THEN** el sistema la busca a LRCLIB per artista, títol i durada i la desa amb la clau de Spotify

#### Scenario: Bingo i Descobriment
- **WHEN** la partida és de Bingo o Descobriment i la cançó ve d'una playlist de Spotify
- **THEN** la lletra s'identifica també per l'identificador de Spotify

#### Scenario: Cançó sense id de Spotify
- **WHEN** una cançó no té identificador de Spotify (playlist local)
- **THEN** la lletra s'identifica per artista i títol

#### Scenario: Els registres amb clau de Spotify no caduquen
- **WHEN** una cançó amb clau de Spotify té registre a `song_lyrics`, amb lletra o marcada com a sense lletra
- **THEN** el registre no caduca i la cançó no es torna a cercar a LRCLIB

#### Scenario: Sense lletra sense id de Spotify
- **WHEN** una cançó identificada per artista i títol porta més de 7 dies marcada com a sense lletra
- **THEN** el sistema la torna a cercar

### Requirement: Cerca de lletres del catàleg BSO per lots
El sistema SHALL oferir un script de manteniment que cerca a LRCLIB la lletra de les cançons actives del catàleg BSO i les desa a `song_lyrics` amb la clau de Spotify. L'script SHALL ser un simulacre per defecte i només escriure amb una opció explícita, i SHALL informar de les cançons trobades, no trobades i dubtoses.

#### Scenario: Simulacre
- **WHEN** s'executa l'script sense l'opció d'escriptura
- **THEN** mostra per a cada cançó si s'ha trobat lletra i no modifica `song_lyrics`

#### Scenario: Escriptura
- **WHEN** s'executa l'script amb l'opció d'escriptura
- **THEN** desa les lletres trobades amb la clau de Spotify i les no trobades com a `not_found`

#### Scenario: Cançó ja desada
- **WHEN** una cançó ja té registre a `song_lyrics`, amb lletra o sense
- **THEN** l'script no la torna a buscar

#### Scenario: Tornar a cercar les sense lletra
- **WHEN** s'executa l'script amb l'opció de reintent
- **THEN** torna a cercar les cançons registrades com a sense lletra

#### Scenario: Coincidència dubtosa
- **WHEN** LRCLIB només retorna candidats amb un títol o una durada que no coincideixen
- **THEN** l'script no desa cap lletra per a aquesta cançó i la llista com a dubtosa
