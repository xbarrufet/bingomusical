# karaoke-session Specification

## Purpose

Activitat Karaoke: una sala sense joc ni playlist on la música i la lletra sonen a les pantalles, creada des de la portada i gestionada des d'una consola d'administració pròpia fins que s'acaba la sessió.

## Requirements

### Requirement: Inici de Karaoke des de la portada
L'organitzador SHALL poder crear una sessió de Karaoke amb el botó «Karaoke» de la portada, sense passar pel wizard de partida ni triar cap playlist. La sessió SHALL tenir codi de sala, QR d'accés per als jugadors i la mateixa vinculació de Smart TV que una partida.

#### Scenario: Crear la sessió
- **WHEN** l'organitzador prem «Karaoke» a la portada
- **THEN** es crea una sessió de tipus `karaoke` amb codi de sala i s'obre la consola d'administració de Karaoke

#### Scenario: Finestra de la pantalla
- **WHEN** es crea la sessió de Karaoke
- **THEN** no s'obre cap finestra emergent i la consola ofereix «Monitor en aquesta pantalla» (a Admin PC) i «Monitor a la SmartTV» per mostrar la pantalla

#### Scenario: Sense Spotify connectat
- **WHEN** l'organitzador no té Spotify connectat i prem «Karaoke»
- **THEN** se li demana connectar Spotify abans de crear la sessió, com amb una partida

### Requirement: Consola d'administració de Karaoke
La consola SHALL utilitzar la capçalera i la fitxa de cançó comunes, i els mateixos controls «Pausa» i «Següent» que les altres consoles. La fitxa SHALL mostrar número a la dreta i títol, artista i any a sota, amb portada si està disponible. Sota aquests elements SHALL mostrar el camp de cerca, la cua amb una acció «Cancel·la» per petició i l’ajust de sincronització de la lletra. SHALL oferir els controls de TV i dispositiu disponibles i l’acció «Finalitzar la sessió».

#### Scenario: Contingut de la consola
- **WHEN** l'organitzador obre la consola d'una sessió de Karaoke
- **THEN** hi veu la fitxa comuna, «Pausa», «Següent», la cerca, la cua, l’ajust de sincronització de la lletra, els controls compartits disponibles i l’acció per finalitzar

#### Scenario: Sense jugadors
- **WHEN** la sessió no té cap jugador
- **THEN** l'organitzador pot afegir cançons i reproduir igualment

### Requirement: Pantalla de Karaoke
La pantalla pública i la de la TV vinculada SHALL reutilitzar la vista de pantalla de les partides i SHALL mostrar la cançó que sona (títol i artista), la lletra, la cua de peticions amb el nom de la persona i la cançó, i el QR i el codi de sala per unir-se.

#### Scenario: Cançó en curs
- **WHEN** hi ha una cançó que sona
- **THEN** la pantalla mostra títol, artista i lletra i, apart, la cua de les propostes pendents

#### Scenario: Cua buida i res no sona
- **WHEN** no sona cap cançó i la cua és buida
- **THEN** la pantalla convida a afegir una cançó i mostra el QR i el codi de sala

#### Scenario: Ordre de la cua
- **WHEN** la pantalla mostra la cua
- **THEN** les peticions surten en ordre d'arribada, amb la propera a dalt

### Requirement: Finalització de la sessió
L'organitzador SHALL poder finalitzar la sessió des de la consola. En finalitzar-la, la música s'atura, no s'accepta cap petició nova i les pantalles i els jugadors veuen que la sessió ha acabat.

#### Scenario: Finalitzar
- **WHEN** l'organitzador finalitza la sessió de Karaoke
- **THEN** la sessió passa a `finished`, deixa de sonar la música i les pantalles mostren la pantalla de final

#### Scenario: Petició després de finalitzar
- **WHEN** un jugador intenta afegir una petició a una sessió finalitzada
- **THEN** la petició es rebutja amb `game_finished`

### Requirement: Sessions de Karaoke a les partides obertes
Les sessions de Karaoke obertes SHALL poder-se recuperar des de la portada de l'organitzador, indicades com a Karaoke i no com a partida de joc.

#### Scenario: Recuperar una sessió
- **WHEN** l'organitzador té una sessió de Karaoke oberta i torna a la portada
- **THEN** la veu a la llista de sessions obertes amb l'etiqueta Karaoke i pot reprendre-la
