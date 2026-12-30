# home-screen Specification

## Purpose

La pantalla principal ofereix una entrada visual clara al Bingo Musical i guia l’usuari cap a iniciar sessió, connectar Spotify o crear una partida segons el seu estat actual.

## Requirements

### Requirement: La portada mostra una composició visual de Bingo Musical
La pantalla principal SHALL mostrar la imatge `public/imgs/bingo_background.jpeg` com a fons, un logo gran de Bingo Musical al centre i una top bar separada del contingut principal.

#### Scenario: Usuari obre la ruta inicial
- **WHEN** s’obre la ruta `/` sense una partida, pantalla o panell d’administració seleccionats
- **THEN** es mostra la portada amb el fons, el logo central i la top bar, sense mostrar d’entrada el formulari complet de creació de partida

#### Scenario: Portada en una pantalla estreta
- **WHEN** la ruta inicial es visualitza en un dispositiu mòbil
- **THEN** el logo, els textos i els botons continuen sent visibles i accionables sense desbordament horitzontal

### Requirement: La top bar reflecteix la sessió de l’usuari
La top bar SHALL mostrar el logo petit de Bingo Musical, el nom de l’usuari autenticat quan n’hi hagi un i un indicador textual de si la sessió està connectada.

#### Scenario: Usuari no autenticat
- **WHEN** `/api/auth/me` indica que no hi ha una sessió vàlida
- **THEN** la top bar no mostra un nom d’usuari autenticat i indica que l’usuari no està connectat

#### Scenario: Usuari autenticat
- **WHEN** `/api/auth/me` indica una sessió vàlida
- **THEN** la top bar mostra `auth.user.displayName` i, si no existeix, utilitza `auth.user.email` com a nom visible, i indica que l’usuari està connectat

### Requirement: La top bar mostra l’estat de Spotify
La top bar SHALL mostrar un botó amb el logo de Spotify i el text `Reconnecta`; el botó SHALL usar l’estat de `/api/spotify/status` per diferenciar visualment una connexió activa d’una connexió absent.

#### Scenario: Spotify connectat
- **WHEN** l’usuari està autenticat i `/api/spotify/status` retorna `authenticated: true`
- **THEN** el botó `Reconnecta` es mostra en verd i permet tornar a iniciar el flux de connexió de Spotify

#### Scenario: Spotify desconnectat
- **WHEN** Spotify no està connectat per a l’usuari actual
- **THEN** el botó `Reconnecta` es mostra en gris i, en activar-lo, inicia la connexió OAuth de Spotify si l’usuari està autenticat

#### Scenario: Usuari no autenticat prem Spotify
- **WHEN** un usuari sense sessió prem el botó de Spotify
- **THEN** el sistema no inicia OAuth de Spotify i el guia a iniciar sessió

### Requirement: L’acció central és contextual
La portada SHALL mostrar una única acció principal sota el logo central, amb el text i el comportament següents: `Login` per a usuaris no autenticats, `Nova Partida` per a usuaris autenticats amb Spotify connectat i `Reconnecta a Spotify` per a usuaris autenticats sense Spotify connectat.

#### Scenario: Usuari no autenticat
- **WHEN** l’estat d’autenticació és `authenticated: false`
- **THEN** l’acció central mostra `Login` i obre el flux d’autenticació existent

#### Scenario: Usuari autenticat i Spotify connectat
- **WHEN** l’estat d’autenticació és vàlid i Spotify retorna `authenticated: true`
- **THEN** l’acció central mostra `Nova Partida` i obre el flux existent de preparació i creació de partida

#### Scenario: Usuari autenticat però Spotify desconnectat
- **WHEN** l’estat d’autenticació és vàlid i Spotify retorna `authenticated: false`
- **THEN** l’acció central mostra `Reconnecta a Spotify` i inicia el flux OAuth de Spotify

### Requirement: Els estats de la portada fallen de manera segura
La pantalla principal SHALL conservar una acció recuperable si la consulta d’autenticació o Spotify falla, sense tractar l’usuari com a autenticat ni donar per connectat Spotify.

#### Scenario: Error en consultar l’estat
- **WHEN** una de les consultes d’estat retorna un error de xarxa o del servidor
- **THEN** la portada mostra l’estat no autenticat/no connectat, manté una acció de login o connexió disponible i no exposa detalls tècnics a la composició principal

### Requirement: Botó d'entrada a Karaoke
La portada SHALL mostrar un botó «Karaoke» al costat de «Nova partida» per a l'organitzador amb sessió i Spotify llestos. En prémer-lo es crea una sessió de Karaoke sense passar pel wizard.

#### Scenario: Botons de la portada
- **WHEN** l'organitzador té la sessió iniciada i Spotify connectat
- **THEN** la portada mostra «Nova partida» i «Karaoke» un al costat de l'altre

#### Scenario: Sense sessió o sense Spotify
- **WHEN** l'organitzador no té la sessió iniciada o no té Spotify connectat
- **THEN** «Karaoke» guia pels mateixos passos previs que «Nova partida»

#### Scenario: Pantalla estreta
- **WHEN** la portada es visualitza en un mòbil
- **THEN** els dos botons continuen visibles i accionables, un sota l'altre si cal

### Requirement: Acceso a Settings desde la portada de PC
La portada principal del organizador SHALL mostrar un icono de engranaje que abra la pantalla de mantenimiento del catálogo Hitster, sin añadir ese acceso a player ni a admin móvil.

#### Scenario: Organizador autenticado en la portada
- **WHEN** un organizador autenticado abre `/`
- **THEN** ve un icono de Settings accesible con nombre o tooltip y puede abrir la pantalla de mantenimiento

#### Scenario: Acceso desde player
- **WHEN** un participante abre `/player`
- **THEN** no ve el icono ni puede acceder al mantenimiento desde la interfaz de player

#### Scenario: Acceso desde admin móvil
- **WHEN** el organizador abre `/admin/mobile`
- **THEN** no ve el icono de Settings en esa experiencia

#### Scenario: Usuario no autenticado
- **WHEN** un usuario sin sesión pulsa el acceso directo de mantenimiento o navega a su pantalla
- **THEN** se muestra el flujo de login existente y no se exponen datos del catálogo

### Requirement: Accessos de xarxa visibles sense scroll
La portada d’administració d’escriptori SHALL mostrar els QR d’accés en una columna lateral dreta, separada del bloc principal de la portada, perquè siguin visibles sense haver de desplaçar la pàgina en una pantalla d’escriptori habitual.

#### Scenario: Portada d’escriptori amb accessos
- **WHEN** l’organitzador obre la portada des d’un ordinador o una pantalla ampla
- **THEN** els QR d’Admin mòbil i Jugadors apareixen a la columna dreta i els seus enllaços continuen disponibles

#### Scenario: Portada estreta
- **WHEN** la portada es visualitza en una pantalla estreta
- **THEN** el bloc d’accessos s’apila sota el contingut principal sense desbordament horitzontal
