# Spec Delta

## ADDED Requirements

### Requirement: Opció Hitster Custom al wizard
El pas 1 del wizard SHALL mostrar `Hitster Custom` com a joc disponible i SHALL permetre seleccionar-lo amb les seves opcions de dificultat i durada de reproducció.

#### Scenario: Selecció de Hitster Custom
- **WHEN** l’organitzador selecciona Hitster Custom al pas 1
- **THEN** el joc queda seleccionat i es mostren les opcions específiques de Hitster Custom

#### Scenario: Valors inicials
- **WHEN** l’organitzador obre la configuració de Hitster Custom
- **THEN** veu `Basic` i 25 segons com a valors inicials

### Requirement: Selecció de playlist per a Hitster Custom
Quan el joc és Hitster Custom, el pas 2 SHALL mostrar les playlists de Spotify de l’organitzador, SHALL exigir-ne una i SHALL permetre playlists de qualsevol mida amb almenys una cançó.

#### Scenario: Playlist compatible
- **WHEN** l’organitzador selecciona una playlist de Spotify amb almenys una cançó
- **THEN** el botó de crear la sala queda disponible

#### Scenario: Sense playlists
- **WHEN** l’organitzador no té cap playlist disponible amb cançons
- **THEN** el pas 2 mostra un missatge explicatiu i no permet crear la sala

### Requirement: Avís d’enriquiment MusicBrainz
El pas 2 de Hitster Custom SHALL informar que les cançons es verificaran amb MusicBrainz just abans de reproduir-les, que el servei és gratuït i que s’utilitzarà el correu de l’administrador per identificar les peticions.

#### Scenario: Avís visible
- **WHEN** l’organitzador arriba al pas 2 de Hitster Custom
- **THEN** veu l’avís sobre la consulta de MusicBrainz, el seu cost gratuït i l’ús del correu de l’administrador

#### Scenario: Cançons no verificables
- **WHEN** l’organitzador llegeix l’avís de Hitster Custom
- **THEN** també se l’informa que les cançons no verificables amb prou confiança s’ometran automàticament

### Requirement: Creació de la sala Hitster Custom
En confirmar el pas 2 de Hitster Custom, el wizard SHALL crear una sala amb la playlist i la configuració triades i SHALL mostrar el pas 3 sense fer l’enriquiment complet de la playlist.

#### Scenario: Sala creada
- **WHEN** l’organitzador confirma una playlist vàlida de Hitster Custom
- **THEN** es crea una sala `lobby` amb `gameType: hitster-custom` i la playlist seleccionada

#### Scenario: Error en crear la sala
- **WHEN** el servidor rebutja la playlist o la configuració
- **THEN** el wizard mostra l’error al pas 2 i conserva la selecció de l’organitzador
