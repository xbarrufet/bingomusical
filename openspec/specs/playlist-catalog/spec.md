# playlist-catalog Specification

## Purpose

Catàleg de playlists disponibles per crear partides: fitxers JSON locals i playlists importades de Spotify.

## Requirements

### Requirement: Playlists locals
El sistema SHALL llegir cada fitxer `.json` de `public/playlists` com una playlist amb `id` igual al nom del fitxer, nom, descripció, URL de Spotify opcional i cançons (`temes` amb número, títol i artista).

#### Scenario: Camps alternatius
- **WHEN** una cançó usa `cancion`, `titol` o `title` (i `autor`, `artista` o `artist`)
- **THEN** es normalitza a títol i artista

#### Scenario: Cançons sense títol
- **WHEN** una entrada de `temes` no té títol
- **THEN** s’ignora

### Requirement: Llistat de playlists
`GET /api/playlists` SHALL retornar totes les playlists (locals i importades) sense la llista de cançons.

#### Scenario: Llistat
- **WHEN** es fa la petició
- **THEN** cada element inclou id, nom, descripció, URL de Spotify i `songCount`

### Requirement: Importació des de Spotify
`POST /api/playlists/import` SHALL importar una playlist de Spotify per URL per a un organitzador autenticat amb Spotify connectat.

#### Scenario: Spotify no connectat
- **WHEN** l’organitzador no té connexió amb Spotify
- **THEN** el sistema respon 401 amb `code: spotify_auth_required`

#### Scenario: Importació correcta
- **WHEN** la URL és vàlida i Spotify respon
- **THEN** el sistema respon 201 amb el resum de la playlist

### Requirement: Límits de mida de playlist
El rang de cançons d'una playlist SHALL ser una propietat de cada joc: el Bingo exigeix entre `BINGO_MIN_PLAYLIST_SONGS` (25 per defecte) i `BINGO_MAX_PLAYLIST_SONGS` (90 per defecte) cançons; Descobriment i Hitster no tenen rang (n'hi ha prou amb una). Al Bingo el mínim rebutja i el màxim retalla a l'atzar, i importar una playlist no aplica cap rang.

#### Scenario: Valors de configuració invàlids
- **WHEN** el mínim o màxim no és un enter positiu vàlid, o el màxim és inferior al mínim
- **THEN** s’usen els valors per defecte

#### Scenario: Bingo amb una playlist massa curta
- **WHEN** es vol usar en una partida de Bingo una playlist amb menys del mínim (25) de cançons
- **THEN** es rebutja amb un missatge que indica el rang

#### Scenario: Descobriment i Hitster sense rang
- **WHEN** es vol usar en una partida de Descobriment (o Hitster) una playlist de qualsevol mida, per exemple 8 o 300 cançons
- **THEN** és vàlida mentre tingui almenys una cançó

#### Scenario: Bingo amb una playlist més llarga que el màxim
- **WHEN** es crea i s'inicia una partida de Bingo amb una playlist de 300 cançons
- **THEN** la partida usa exactament 90 cançons úniques triades a l'atzar de la playlist, i `maxSongs` és 90

#### Scenario: La selecció no canvia
- **WHEN** una partida de Bingo amb una playlist retallada es torna a llegir o es reprèn
- **THEN** conserva les mateixes cançons

#### Scenario: Playlist dins del rang
- **WHEN** la playlist del Bingo té entre el mínim i el màxim de cançons
- **THEN** s'usen totes, sense triar-ne cap a l'atzar

#### Scenario: Catàleg
- **WHEN** es consulta `GET /api/games/catalog`
- **THEN** cada joc inclou `playlistLimits` amb `{ min, max }` si té rang, o `null` si no en té

#### Scenario: Importació
- **WHEN** s'importa una playlist de Spotify per URL
- **THEN** no es rebutja per mida; el rang es comprova en crear la partida del joc triat
