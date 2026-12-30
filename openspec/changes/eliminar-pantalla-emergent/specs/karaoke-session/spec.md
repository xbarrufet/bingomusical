## MODIFIED Requirements

### Requirement: Inici de Karaoke des de la portada
L'organitzador SHALL poder crear una sessió de Karaoke amb el botó «Karaoke» de la portada, sense passar pel wizard de partida ni triar cap playlist. La sessió SHALL tenir codi de sala, QR d'accés per als jugadors i la mateixa vinculació de Smart TV que una partida.

#### Scenario: Crear la sessió
- **WHEN** l'organitzador prem «Karaoke» a la portada
- **THEN** es crea una sessió de tipus `karaoke` amb codi de sala i s'obre la consola d'administració de Karaoke

#### Scenario: Finestra de la pantalla
- **WHEN** es crea la sessió de Karaoke
- **THEN** no s'obre cap finestra emergent i la consola ofereix «Llençar SmartTV» (a Admin PC) i «Vincular TV» per mostrar la pantalla

#### Scenario: Sense Spotify connectat
- **WHEN** l'organitzador no té Spotify connectat i prem «Karaoke»
- **THEN** se li demana connectar Spotify abans de crear la sessió, com amb una partida
