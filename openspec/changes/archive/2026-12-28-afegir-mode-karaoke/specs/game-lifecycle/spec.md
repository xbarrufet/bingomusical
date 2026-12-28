## ADDED Requirements

### Requirement: El tipus karaoke al catàleg i a la creació
El catàleg de jocs SHALL incloure el tipus `karaoke`, sense configuració ni playlist. La creació d'una partida de tipus `karaoke` SHALL ser vàlida sense playlist, SHALL generar un codi de sala i NO SHALL requerir jugadors connectats per fer sonar cançons.

#### Scenario: Crear Karaoke
- **WHEN** l'organitzador crea una partida de tipus `karaoke` sense playlist
- **THEN** es crea amb codi de sala, estat actiu i cua buida

#### Scenario: Estat de la sessió
- **WHEN** una sessió de Karaoke està oberta
- **THEN** accepta peticions i «Reprodueix» sense cap pas previ d'inici

#### Scenario: Wizard
- **WHEN** l'organitzador obre el wizard de nova partida
- **THEN** Karaoke no hi apareix com a joc a triar

#### Scenario: Sense cartró ni extracció
- **WHEN** es crea una partida de tipus `karaoke`
- **THEN** no es generen cartrons i no es pot fer `draw` ni `reveal`

### Requirement: Vistes segons l'audiència en Karaoke
Les vistes de pantalla i de jugador d'una sessió de Karaoke SHALL incloure la cua i la cançó actual, i SHALL indicar a la vista de jugador quina és la seva pròpia petició sense revelar identificadors dels altres. Cap token ni identificador de jugador SHALL sortir a la cua de les vistes públiques.

#### Scenario: Vista de pantalla
- **WHEN** la pantalla consulta la sessió
- **THEN** rep la cançó actual i la cua amb nom i cançó de cada petició, sense cap token

#### Scenario: Vista de jugador
- **WHEN** un jugador consulta la sessió
- **THEN** rep la cua i, si s'identifica, la seva petició surt marcada per poder cancel·lar-la
