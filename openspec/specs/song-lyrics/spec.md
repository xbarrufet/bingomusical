# song-lyrics Specification

## Purpose

Obtenir les lletres de les cançons d'una partida des d'LRCLIB, guardar-les en una cache compartida i precarregar-les amb un progrés visible per a l'organitzador.

## Requirements

### Requirement: Cerca de la lletra a LRCLIB
El sistema SHALL buscar la lletra d'una cançó per artista, títol i durada a LRCLIB sense autenticació, i SHALL preferir la versió sincronitzada (LRC) i guardar també el text pla si existeix.

#### Scenario: Lletra sincronitzada trobada
- **WHEN** LRCLIB retorna una lletra amb `syncedLyrics` per a l'artista, el títol i una durada coincident
- **THEN** el sistema guarda la lletra sincronitzada i el text pla

#### Scenario: Només text pla
- **WHEN** LRCLIB només té `plainLyrics`
- **THEN** el sistema la guarda marcada com a no sincronitzada

#### Scenario: Cançó instrumental o inexistent
- **WHEN** LRCLIB no retorna cap lletra o la cançó és instrumental
- **THEN** el sistema registra la cançó com a sense lletra i no fa fallar l'operació

### Requirement: Cache persistent de lletres
El sistema SHALL guardar les lletres a la taula `song_lyrics` de Supabase, identificades per cançó, i SHALL reutilitzar-les entre partides i organitzadors sense tornar a consultar LRCLIB. Les cançons sense lletra SHALL guardar-se com a `not_found`.

#### Scenario: Cançó ja a la cache
- **WHEN** una cançó ja té registre a `song_lyrics`
- **THEN** no es fa cap petició a LRCLIB

#### Scenario: Cache negatiu
- **WHEN** una cançó consta com a `not_found`
- **THEN** no es torna a consultar LRCLIB en la mateixa partida ni en les següents durant el període de validesa

### Requirement: Precàrrega per lots
`POST /api/games/:id/lyrics/prefetch` SHALL processar un lot de cançons de la playlist de la partida i SHALL retornar el progrés `{ done, total, found, missing }`. El client SHALL repetir la petició fins que `done` arribi a `total`. Només l'organitzador de la partida hi pot accedir.

#### Scenario: Lot processat
- **WHEN** l'organitzador crida el punt d'entrada i queden cançons per processar
- **THEN** es processa un lot, es guarda a la cache i es retorna el progrés actualitzat

#### Scenario: Tot processat
- **WHEN** totes les cançons ja són a la cache
- **THEN** respon `done == total` sense consultar LRCLIB

#### Scenario: Error en una cançó
- **WHEN** LRCLIB falla o no respon per a una cançó
- **THEN** la cançó es compta com a processada sense lletra i el lot continua

#### Scenario: Partida amb lletres desactivades
- **WHEN** la configuració `lyrics` de la partida és `off`
- **THEN** la precàrrega no descarrega res i retorna `total: 0`

### Requirement: Comptador de progrés a l'administració
El pas 3 del wizard SHALL mostrar un comptador del tipus "Lletres 15/40", una barra de progrés, una estimació del temps restant i el nombre de cançons sense lletra. El botó "Inici Partida" SHALL romandre sempre actiu.

#### Scenario: Descàrrega en curs
- **WHEN** hi ha lots pendents
- **THEN** es mostra el comptador, la barra i, un cop hi ha prou lots acabats, el temps restant estimat només sobre les cançons que cal descarregar

#### Scenario: Iniciar abans d'acabar
- **WHEN** l'organitzador prem "Inici Partida" amb la descàrrega encara en curs
- **THEN** la partida s'inicia i la precàrrega no bloqueja l'inici

#### Scenario: Cançons sense lletra
- **WHEN** la descàrrega acaba amb cançons sense lletra
- **THEN** el comptador mostra quantes n'hi ha, sense error

#### Scenario: Pantalla estreta
- **WHEN** el comptador es veu en una pantalla de 760px d'amplada o menys
- **THEN** es veu sencer, sense scroll horitzontal

### Requirement: Càrrega puntual en extreure una cançó
En extreure una cançó (`draw`) sense lletra a la cache, el sistema SHALL intentar carregar-la en paral·lel a la reproducció, i SHALL continuar la jugada encara que no la trobi.

#### Scenario: Lletra no precarregada
- **WHEN** s'extreu una cançó que no és a la cache
- **THEN** la cançó sona sense esperar la lletra i aquesta es carrega en paral·lel

#### Scenario: Fallada de LRCLIB en jugar
- **WHEN** LRCLIB no respon durant el `draw`
- **THEN** la jugada continua i la cançó es marca sense lletra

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
