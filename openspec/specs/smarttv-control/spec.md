# smarttv-control Specification

## Purpose

Permet vincular una Smart TV a una partida mitjançant un codi curt, sense cap login a la TV, i controlar-hi la reproducció amb el comandament a distància amb permisos limitats a aquella partida.

## Requirements

### Requirement: La TV obté un codi de vinculació
En obrir `/smarttv` sense cap vinculació activa, el sistema SHALL mostrar un codi de vinculació curt i temporal, diferent del codi de sala, i SHALL esperar que un organitzador el vinculi a una partida.

#### Scenario: TV sense vinculació
- **WHEN** s'obre `/smarttv` en una TV que no està vinculada
- **THEN** es mostra un codi de vinculació i la indicació d'escriure'l al panell d'administració de la partida
- **AND** no es demana cap inici de sessió a la TV

#### Scenario: Codi caducat
- **WHEN** el codi mostrat caduca sense haver estat vinculat
- **THEN** la TV obté i mostra un codi nou automàticament

### Requirement: Vinculació des del panell d'administració
L'organitzador SHALL poder vincular una TV a la seva partida escrivint al panell d'administració el codi que mostra la TV. El codi de vinculació NO SHALL coincidir ni derivar del codi de sala, i només l'amfitrió de la partida SHALL poder vincular-hi una TV.

#### Scenario: Vinculació correcta
- **WHEN** l'amfitrió escriu un codi vàlid i vigent al panell d'una partida
- **THEN** la TV passa a mostrar la vista d'aquella partida amb els controls

#### Scenario: Codi invàlid o caducat
- **WHEN** l'organitzador escriu un codi inexistent, caducat o ja vinculat
- **THEN** la vinculació es rebutja amb un missatge d'error i cap TV queda vinculada

#### Scenario: Altre organitzador
- **WHEN** un organitzador que no és l'amfitrió intenta vincular una TV a la partida
- **THEN** la petició es rebutja amb 403

#### Scenario: Codi de sala no serveix
- **WHEN** algú intenta vincular una TV amb el codi de sala de la partida
- **THEN** la vinculació es rebutja

### Requirement: Vinculació en partides sense sala
La vinculació SHALL funcionar igual en les partides de Descobriment, que no tenen codi de sala visible.

#### Scenario: Descobriment
- **WHEN** l'organitzador vincula una TV a una partida de Descobriment
- **THEN** la TV mostra la vista d'aquella partida amb els controls

### Requirement: Token de control limitat
En vincular-se, la TV SHALL rebre un token de control limitat a aquella partida i a les accions `pause`, `resume`, `reveal`, `draw` i l'ajust de la sincronització de la lletra. El token NO SHALL permetre cap altra acció, ni sobre aquella partida ni sobre una altra.

#### Scenario: Acció permesa
- **WHEN** la TV vinculada executa `pause`, `resume`, `reveal`, `draw` o l'ajust de la sincronització de la lletra amb el seu token
- **THEN** l'acció s'aplica igual que si l'hagués executada l'organitzador

#### Scenario: Acció no permesa
- **WHEN** la TV intenta amb el seu token tancar la partida, canviar la playlist, iniciar-la, crear-ne una o accedir a Spotify
- **THEN** la petició es rebutja amb 403

#### Scenario: Una altra partida
- **WHEN** la TV intenta executar una acció sobre una partida diferent de la vinculada
- **THEN** la petició es rebutja amb 403

### Requirement: La vista de la TV amb controls
Una TV vinculada SHALL mostrar la mateixa informació que la pantalla pública (cançó, QR, lletra i, a Descobriment, la llista de cançons) i SHALL afegir una barra de controls amb Pausa, Reprèn, Revela i Nova cançó, navegable i activable només amb el comandament a distància.

#### Scenario: Mateixa informació
- **WHEN** una TV vinculada mostra la partida
- **THEN** la cançó, el QR, la lletra i la llista es comporten igual que a la pantalla pública

#### Scenario: Control amb el comandament
- **WHEN** l'usuari mou el focus per la barra amb les fletxes i prem OK sobre un control
- **THEN** s'executa l'acció corresponent i la vista es refresca amb el nou estat

#### Scenario: Pausa i represa alternes
- **WHEN** la partida està en pausa
- **THEN** la barra ofereix Reprèn; i quan no ho està, ofereix Pausa

#### Scenario: Barra amagable
- **WHEN** passa un temps sense cap tecla del comandament
- **THEN** la barra s'amaga perquè no tapi la lletra, i reapareix en prémer qualsevol tecla

### Requirement: La TV conserva la vinculació
Una TV vinculada SHALL continuar vinculada després de recarregar-se o reiniciar-se, mentre la partida estigui activa.

#### Scenario: Reinici de la TV
- **WHEN** la TV es reinicia o es recarrega a mitja partida
- **THEN** torna a mostrar la vista de la partida amb els controls sense demanar un codi nou

### Requirement: Revocació en tancar la partida
Quan una partida queda `finished`, la sessió SmartTV SHALL continuar vinculada en només lectura per mostrar la pantalla final, i SHALL deixar d'autoritzar qualsevol acció de control. La TV SHALL crear una vinculació nova quan l'usuari demani una partida nova.

#### Scenario: Partida tancada
- **WHEN** l'organitzador tanca la partida
- **THEN** la TV conserva la sessió i mostra la pantalla final amb la classificació

#### Scenario: Ús després del tancament
- **WHEN** la TV intenta una acció amb un token d'una partida tancada
- **THEN** la petició es rebutja

#### Scenario: Nova partida des de la TV
- **WHEN** l'usuari prem «Nova partida» a la pantalla final de la TV
- **THEN** la TV descarta la vinculació acabada i mostra un codi nou per vincular la pròxima partida

#### Scenario: Partida eliminada o sessió revocada
- **WHEN** la partida desapareix o la sessió és revocada explícitament
- **THEN** la TV descarta la vinculació i mostra un codi nou

### Requirement: Control concurrent
L'organitzador i la TV vinculada SHALL poder controlar la mateixa partida alhora, i l'estat resultant SHALL ser coherent per als dos.

#### Scenario: Ordre des de la TV
- **WHEN** la TV pausa la partida
- **THEN** el panell d'administració mostra la partida en pausa en el següent refresc

#### Scenario: Ordre repetida
- **WHEN** l'organitzador i la TV envien la mateixa ordre gairebé alhora
- **THEN** la partida acaba en l'estat esperat sense error visible per a cap dels dos

### Requirement: Ajust de la sincronització de la lletra
Quan la partida té lletra activada i la lletra de la cançó actual té temps, la barra de controls de la TV vinculada SHALL oferir els controls «− 0,5 s» i «+ 0,5 s» de la sincronització i mostrar el desfasament actual. La pantalla pública oberta per un navegador amb sessió d'organitzador SHALL oferir-ne els mateixos controls; la que no en té, no.

#### Scenario: Ajust des de la TV
- **WHEN** l'usuari prem «+ 0,5 s» a la barra de la TV vinculada
- **THEN** el desfasament de la lletra augmenta 0,5 s, es mostra el valor nou i la lletra queda sincronitzada amb aquest desfasament

#### Scenario: Lletra sense temps
- **WHEN** la cançó actual només té la lletra en text pla
- **THEN** els controls de sincronització no apareixen, perquè no hi ha res a desplaçar

#### Scenario: Partida sense lletra
- **WHEN** la lletra està desactivada
- **THEN** els controls de sincronització no apareixen

#### Scenario: Pantalla pública sense sessió
- **WHEN** la pantalla pública és oberta des d'un navegador sense sessió d'organitzador (per exemple, un mirall)
- **THEN** no mostra cap control

### Requirement: Lletra sense temps a la pantalla de TV
Quan la lletra de la cançó només existeix en text pla, la pantalla de TV (pública o vinculada) SHALL mostrar-la sencera, repartida en columnes i amb una mida de text adaptada perquè hi càpiga sense tallar-se.

#### Scenario: Lletra llarga en text pla
- **WHEN** la cançó revelada té una lletra llarga sense temps
- **THEN** la TV la mostra sencera en diverses columnes dins de la zona de la lletra, sense que cap línia quedi tallada

#### Scenario: Canvi de mida de la pantalla
- **WHEN** la finestra de la pantalla de TV canvia de mida
- **THEN** el text es torna a ajustar perquè es continuï veient sencer

### Requirement: Smart TV can start an eligible lobby
Una Smart TV vinculada SHALL offer an action to start the current lobby when the game accepts players; activating it SHALL use the same start validation as the organizer and update the screen to the playing state.

#### Scenario: Start lobby from Smart TV
- **WHEN** a linked Smart TV shows a player-accepting game in `lobby` state
- **THEN** it shows `Començar partida`, and activating it starts the game and refreshes the screen

#### Scenario: Start action is unavailable for unsupported lobbies
- **WHEN** a linked Smart TV shows a discovery or already-playing game
- **THEN** it does not offer the lobby start action

### Requirement: Autovinculació d'una pestanya SmartTV llençada des del panell
Quan `/smarttv?autopair=1` s'obre des del panell d'administració de la mateixa aplicació (mateix origen, amb `window.opener`), la pestanya SHALL crear la seva sessió de TV i enviar el codi de vinculació a l'opener, i l'opener SHALL vincular-lo a la partida actual amb la mateixa operació que la vinculació manual. L'opener NOMÉS SHALL acceptar el missatge si prové de la finestra que ha obert i del mateix origen.

#### Scenario: Autovinculació correcta
- **WHEN** l'organitzador prem «Monitor en aquesta pantalla» al panell d'una partida
- **THEN** s'obre una pestanya `/smarttv?autopair=1`, el panell hi vincula la partida i la pestanya mostra la vista d'aquella partida amb els controls

#### Scenario: Sense opener o error de vinculació
- **WHEN** `/smarttv?autopair=1` s'obre sense opener, o la vinculació automàtica falla
- **THEN** la pestanya mostra el codi de vinculació normal i es pot vincular amb «Monitor a la SmartTV»

#### Scenario: Missatge d'una altra font
- **WHEN** l'opener rep un missatge amb codi d'un origen o d'una finestra que no és la que ha obert
- **THEN** l'ignora i no vincula res

### Requirement: La pestanya autovinculada no trepitja una altra vinculació
La pestanya oberta amb `autopair` SHALL guardar la seva sessió a `sessionStorage` i NO SHALL reutilitzar ni sobreescriure la vinculació guardada a `localStorage` per una altra TV del mateix navegador.

#### Scenario: Una TV vinculada al mateix navegador
- **WHEN** hi ha una vinculació anterior guardada a `localStorage` i s'obre una pestanya `autopair`
- **THEN** la pestanya crea una sessió nova a `sessionStorage` i la vinculació anterior no es modifica

### Requirement: Control de swap a Hitster BSO
Quan la ronda de Hitster BSO està revelada, la barra de controls de la TV vinculada SHALL oferir un control de swap entre el panell d'informació i el de lletra, activable amb el comandament i inactiu si la cançó no té lletra. El swap és un canvi de vista local de la TV i NO SHALL enviar cap acció al servidor ni ampliar les accions permeses del token.

#### Scenario: Swap amb el comandament
- **WHEN** l'usuari prem OK sobre el control de swap a la barra de la TV vinculada
- **THEN** la franja inferior alterna entre informació i lletra sense cap petició d'acció al servidor

#### Scenario: Sense revelar
- **WHEN** la ronda de Hitster BSO no està revelada
- **THEN** la barra no mostra el control de swap

#### Scenario: Cançó sense lletra
- **WHEN** la ronda de Hitster BSO està revelada i la cançó no té lletra
- **THEN** la barra mostra el control de swap inactiu

#### Scenario: Altres jocs
- **WHEN** la partida és de Hitster Hits, Bingo o Descobriment
- **THEN** la barra no mostra el control de swap
