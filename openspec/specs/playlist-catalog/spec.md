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
El sistema SHALL exigir que una playlist tingui entre `BINGO_MIN_PLAYLIST_SONGS` (per defecte 25) i `BINGO_MAX_PLAYLIST_SONGS` (per defecte 90) cançons per ser usada en una partida.

#### Scenario: Valors de configuració invàlids
- **WHEN** el mínim o màxim no és un enter positiu vàlid, o el màxim és inferior al mínim
- **THEN** s’usen els valors per defecte
