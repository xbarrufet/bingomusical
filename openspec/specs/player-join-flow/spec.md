# player-join-flow Specification

## Purpose

Permet que cada participant entri a una sala des de la URL de Player amb el seu nom i el codi mostrat per l’organitzador, i que continuï fins al cartró interactiu quan la partida comença.

## Requirements

### Requirement: Player can enter a room code and name

The system SHALL ask the player for a display name and a room code before attempting to join a game.

#### Scenario: Player submits valid room data
- **WHEN** the player submits a non-empty name and an existing lobby code
- **THEN** the system registers the player in that lobby and shows the waiting state

#### Scenario: Player submits an unknown room code
- **WHEN** the player submits a room code that does not identify an existing game
- **THEN** the system shows a recoverable error and keeps the join form available

#### Scenario: Player submits a duplicate name
- **WHEN** the submitted name is already in use in the selected lobby
- **THEN** the system rejects the registration and asks the player to choose another name

### Requirement: Player can join a lobby or a game in progress

The system SHALL allow player registrations while a game is in its lobby state and while it is playing, as defined by the player-session capability for late entries.

#### Scenario: Player joins before the game starts
- **WHEN** the game is a lobby and the player submits valid join data
- **THEN** the player appears in the Admin participant list and remains in the waiting state

#### Scenario: Player joins a game in progress
- **WHEN** the game is already playing and the player submits a name and room code
- **THEN** the system shows the player's card with the already drawn songs marked, whether the name is new or already registered

### Requirement: Player receives the existing game progression

The system SHALL preserve the current waiting, card generation, song marking and presence behavior after a successful Player registration.

#### Scenario: Organizer starts the game
- **WHEN** the organizer starts a lobby containing the registered player
- **THEN** the system generates or assigns that player’s card and the Player view displays it

#### Scenario: Player reconnects to an existing registration
- **WHEN** a previously registered player returns to the Player URL with its stored participant session
- **THEN** the system restores the player registration and card without creating a duplicate participant

#### Scenario: Player marks a card cell
- **WHEN** the player toggles a non-free cell on the card
- **THEN** the system persists the mark and keeps the card state synchronized with the current game

### Requirement: Player can join through the room link

The system SHALL accept `/player?room=<code>` and show the join form with the room code already filled in, giving the same result as typing that code.

#### Scenario: Player opens the QR link in the browser
- **WHEN** a player scans the QR with the phone camera and opens `/player?room=<code>`
- **THEN** the join form is shown with that room code filled in and only the name left to enter

#### Scenario: Room link has an unknown code
- **WHEN** the player opens `/player?room=<code>` with a code that does not identify a game
- **THEN** the system shows a recoverable error and keeps the join form available

### Requirement: Player can scan the QR inside the app
The Player view SHALL offer a control to scan the join QR with the device camera, working on iOS Safari and Android browsers, and SHALL fill in the room code like the room link does. The control SHALL be hidden when the page hostname is an IPv4 address in the `192.168.0.0/16` range.

#### Scenario: Player scans a valid QR
- **WHEN** the player scans a QR whose URL belongs to the application origin and has a `room` parameter
- **THEN** the room code is filled in and the camera stops

#### Scenario: Player scans an unrelated QR
- **WHEN** the scanned QR is not a join URL of this application
- **THEN** the system ignores it and keeps scanning or shows that it is not a valid bingo QR

#### Scenario: Camera is unavailable or denied
- **WHEN** the camera permission is denied or the page is not served over a secure context
- **THEN** the system shows a recoverable message and the manual room-code field keeps working

#### Scenario: Player opens the app on a local network address
- **WHEN** the page hostname is an IPv4 address in the `192.168.0.0/16` range
- **THEN** the QR scan control is hidden and the player can still enter the room code manually

### Requirement: Scanning a Discovery QR opens the song list
When the player scans, inside the app, a QR whose URL belongs to the application origin and whose room is a `discovery` game, the system SHALL open that game's song list instead of filling in the room code or showing that the game does not accept players. For a bingo game the existing behavior (filling in the room code) SHALL remain.

#### Scenario: Scan a Discovery song-list QR
- **WHEN** the player scans the TV's song-list QR of a `discovery` game
- **THEN** the app opens the song list alone, with no card button

#### Scenario: Scan join QR of a bingo game
- **WHEN** the player scans the QR of a bingo game
- **THEN** the room code is filled in as before

### Requirement: Pantalla de Karaoke del jugador
Un jugador que entra a una sala de Karaoke SHALL veure la pantalla de Karaoke en lloc del cartró: el camp de cerca amb candidats, la cua i la seva petició pendent amb l'acció «Cancel·la». L'entrada SHALL ser igual que a qualsevol sala: codi, QR o enllaç, més el nom.

#### Scenario: Entrar amb el codi
- **WHEN** un jugador entra el codi d'una sala de Karaoke i el seu nom
- **THEN** veu la pantalla de Karaoke amb la cerca i la cua

#### Scenario: Entrar amb el QR
- **WHEN** un jugador escaneja el QR de la sala de Karaoke
- **THEN** entra a la mateixa pantalla de Karaoke

#### Scenario: Triar i enviar
- **WHEN** el jugador selecciona un candidat amb lletra
- **THEN** la cançó s'afegeix a la cua amb el seu nom i la veu a la llista

#### Scenario: Cançó sense lletra
- **WHEN** el jugador selecciona un candidat sense lletra
- **THEN** veu un missatge que no es pot afegir i la cua no canvia

#### Scenario: Ja té una petició
- **WHEN** el jugador ja té una petició a la cua
- **THEN** la cerca no pot afegir-ne cap més fins que la cancel·li o comenci a sonar

#### Scenario: Sessió finalitzada
- **WHEN** l'organitzador finalitza la sessió
- **THEN** el jugador veu que la sessió ha acabat

### Requirement: Player entry uses two clear stages
The Player join screen SHALL present room entry as one direct action without a multi-step progress indicator. It SHALL retain the room-code and player-name fields and use the Bingo Musical logo and Momo Trust Display for the title.

#### Scenario: Player opens the join form
- **WHEN** the player opens `/player` before joining
- **THEN** the join form asks for both room code and player name, shows no progress indicator, and uses the Bingo Musical logo and Momo Trust Display title

#### Scenario: Player enters the lobby
- **WHEN** the player submits valid room and name data
- **THEN** the waiting screen shows the player as inside the room and keeps the existing connected/waiting status

### Requirement: Waiting screen starts near the top
The waiting screen SHALL place the Bingo Musical brand and confirmed-entry content near the top of the mobile viewport without unnecessary vertical centering space.

#### Scenario: Player waits for the game
- **WHEN** a player has joined a lobby that has not started
- **THEN** the screen shows the brand, room confirmation, player-inside message, explanatory text and connected waiting badge in a compact top-aligned layout
