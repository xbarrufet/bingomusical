# karaoke-song-search Specification

## Purpose

Cerca de cançons a Spotify per al Karaoke, amb una llista de candidats seleccionables i una comprovació de la lletra que només es fa quan se'n tria un, des de l'administració i des del jugador.

## Requirements

### Requirement: Cerca de cançons a Spotify
Una sessió de Karaoke SHALL oferir un camp de text que cerca cançons a Spotify i mostra els candidats amb títol, artista i portada. La cerca SHALL funcionar tant des de la consola d'administració com des de la pantalla de Karaoke del jugador, i el servidor SHALL fer la consulta a Spotify amb les credencials de l'organitzador de la sessió.

#### Scenario: Cerca des de l'administració
- **WHEN** l'organitzador escriu un text al camp de cerca
- **THEN** veu una llista de candidats amb títol, artista i portada

#### Scenario: Cerca des del jugador
- **WHEN** un jugador de la sala escriu un text al camp de cerca
- **THEN** veu la mateixa llista de candidats sense necessitar cap compte de Spotify

#### Scenario: Cerca sense resultats
- **WHEN** Spotify no troba cap cançó pel text
- **THEN** es mostra un missatge de cap resultat

#### Scenario: Text massa curt
- **WHEN** el text té menys de dos caràcters
- **THEN** no es fa cap consulta a Spotify

### Requirement: Protecció de la cerca pública
La cerca des del jugador SHALL requerir el token de jugador de la sessió, SHALL funcionar només mentre la sessió no estigui finalitzada i SHALL limitar la freqüència de peticions per jugador. Els secrets de Spotify no SHALL sortir mai del servidor.

#### Scenario: Sense token de jugador
- **WHEN** es crida la cerca sense ser organitzador ni jugador de la sala
- **THEN** respon 401

#### Scenario: Excés de peticions
- **WHEN** un jugador supera el límit de cerques per minut
- **THEN** respon 429 i la pantalla del jugador demana esperar un moment

#### Scenario: Sessió finalitzada
- **WHEN** es fa una cerca en una sessió finalitzada
- **THEN** respon 409 `game_finished`

### Requirement: Comprovació de la lletra en seleccionar
En seleccionar un candidat, el sistema SHALL buscar-ne la lletra a LRCLIB abans d'afegir-lo a la cua, i NO SHALL buscar la lletra dels candidats que només apareixen a la llista. Una cançó amb lletra, sincronitzada o no, SHALL ser acceptada.

#### Scenario: Candidat amb lletra sincronitzada
- **WHEN** es selecciona un candidat amb lletra sincronitzada
- **THEN** la cançó pot afegir-se a la cua

#### Scenario: Candidat amb lletra sense temps
- **WHEN** es selecciona un candidat que només té text pla
- **THEN** la cançó pot afegir-se a la cua

#### Scenario: Candidat sense lletra
- **WHEN** es selecciona un candidat sense lletra o instrumental
- **THEN** no s'afegeix a la cua i es mostra el missatge que no té lletra

#### Scenario: Llista sense consultes de lletra
- **WHEN** es mostren els candidats d'una cerca
- **THEN** no es fa cap petició a LRCLIB fins que algú en seleccioni un

#### Scenario: LRCLIB no respon
- **WHEN** LRCLIB falla en comprovar la lletra
- **THEN** la cançó no s'afegeix i es mostra un missatge d'error que permet tornar-ho a provar
