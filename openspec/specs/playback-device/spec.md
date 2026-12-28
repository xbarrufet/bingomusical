# playback-device Specification

## Purpose

Permet que l'organitzador esculli el dispositiu de Spotify on sona la música de la partida, en lloc de dependre del dispositiu que Spotify marqui com a actiu.

## Requirements

### Requirement: Llistat de dispositius disponibles
`GET /api/spotify/devices` SHALL retornar, per a l'organitzador autenticat i connectat a Spotify, els dispositius que Spotify reporta, amb identificador, nom, tipus, si és l'actiu i si és restringit.

#### Scenario: Llistat correcte
- **WHEN** un organitzador connectat demana el llistat
- **THEN** la resposta inclou cada dispositiu amb `id`, `name`, `type`, `isActive` i `isRestricted`

#### Scenario: Sense dispositius
- **WHEN** Spotify no reporta cap dispositiu
- **THEN** la resposta és 200 amb una llista buida

#### Scenario: Sense sessió o sense connexió
- **WHEN** no hi ha organitzador autenticat o no té Spotify connectat
- **THEN** el sistema respon 401 sense consultar Spotify

### Requirement: Selector de dispositiu a la pantalla de control
La pantalla de control SHALL mostrar un selector amb els dispositius disponibles i un botó per refrescar-lo. Els dispositius restringits SHALL aparèixer deshabilitats.

#### Scenario: Triar un dispositiu
- **WHEN** l'organitzador tria un dispositiu no restringit
- **THEN** la partida desa aquest dispositiu i el selector el mostra com a triat

#### Scenario: Dispositiu restringit
- **WHEN** Spotify marca un dispositiu com a restringit
- **THEN** el selector el mostra deshabilitat i no es pot triar

#### Scenario: Refrescar
- **WHEN** l'organitzador prem el botó de refrescar
- **THEN** el selector es torna a omplir amb els dispositius actuals de Spotify

#### Scenario: Canvi a mitja partida
- **WHEN** l'organitzador tria un altre dispositiu amb la partida en joc
- **THEN** la reproducció següent sona al nou dispositiu sense reiniciar la partida

### Requirement: El dispositiu triat és de la partida
El dispositiu triat SHALL desar-se a la partida, de manera que es conserva en recuperar-la des d'un altre navegador o dispositiu. Només l'organitzador de la partida el pot canviar; una TV vinculada SHALL NOT poder-ho fer.

#### Scenario: Recuperar la partida
- **WHEN** l'organitzador recupera una partida oberta que tenia un dispositiu triat
- **THEN** el selector el mostra com a triat

#### Scenario: Petició de la TV
- **WHEN** una TV vinculada intenta canviar el dispositiu
- **THEN** el sistema respon 403

#### Scenario: Dispositiu no vàlid
- **WHEN** l'organitzador tria un dispositiu que no apareix al llistat de Spotify o que és restringit
- **THEN** el sistema respon 400 i no modifica el dispositiu desat

### Requirement: La reproducció usa el dispositiu triat
Quan la partida té dispositiu triat, el sistema SHALL fer sonar, pausar i reprendre la música d'aquella partida (Bingo, Discovery i Karaoke) en aquest dispositiu. Sense dispositiu triat, el sistema SHALL mantenir el comportament de dispositiu actiu.

#### Scenario: Cançó nova amb dispositiu triat
- **WHEN** es treu una cançó (o es reprodueix una petició del Karaoke) i hi ha un dispositiu triat disponible
- **THEN** la cançó sona en aquest dispositiu encara que Spotify en tingui un altre d'actiu

#### Scenario: Pausa i represa
- **WHEN** l'organitzador pausa o reprèn amb un dispositiu triat disponible
- **THEN** l'ordre s'aplica a aquest dispositiu

#### Scenario: Sense dispositiu triat
- **WHEN** la partida no té dispositiu triat
- **THEN** sona al dispositiu actiu, o al primer no restringit si no n'hi ha cap d'actiu

### Requirement: Fallback avisat quan el dispositiu desapareix
Si el dispositiu triat ja no apareix a Spotify en reproduir, el sistema SHALL reproduir pel comportament de dispositiu actiu i SHALL avisar l'organitzador que el dispositiu triat no està disponible. El dispositiu desat SHALL conservar-se.

#### Scenario: Dispositiu desaparegut
- **WHEN** es reprodueix una cançó i el dispositiu triat no és al llistat de Spotify
- **THEN** la cançó sona al dispositiu actiu i la resposta inclou un avís de dispositiu no disponible

#### Scenario: Dispositiu torna
- **WHEN** el dispositiu triat torna a estar disponible en una reproducció posterior
- **THEN** la cançó sona en aquest dispositiu sense cap avís

#### Scenario: Cap dispositiu disponible
- **WHEN** el dispositiu triat no hi és i Spotify no té cap dispositiu no restringit
- **THEN** el sistema falla demanant obrir Spotify en un dispositiu actiu
