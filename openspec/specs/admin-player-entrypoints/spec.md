# admin-player-entrypoints Specification

## Purpose

Separa l’experiència de l’organitzador (PC amb pantalla TV, o mòbil sense pantalla) i la del jugador en punts d’entrada independents, mantenint una partida compartida però amb navegació, permisos i contingut adequats a cada rol.

## Requirements

### Requirement: Admin PC, Admin mobile and Player have separate entry URLs

The system SHALL expose an Admin PC entry URL (`/admin`), an Admin mobile entry URL (`/admin/mobile`) and a Player entry URL (`/player`) that render the corresponding experience when opened directly. The root URL SHALL behave as an alias of the Admin PC entry.

#### Scenario: Organizer opens Admin PC URL
- **WHEN** an organizer opens `/admin`
- **THEN** the system renders the organizer login or the authenticated Admin experience with TV screen support

#### Scenario: Organizer opens Admin mobile URL
- **WHEN** an organizer opens `/admin/mobile`
- **THEN** the system renders the organizer login or the authenticated Admin experience without TV screen support

#### Scenario: Player opens Player URL
- **WHEN** a participant opens `/player`
- **THEN** the system renders the player join experience without requiring organizer authentication

### Requirement: Admin access remains organizer-protected

The system SHALL require a valid organizer session before allowing an Admin user to create or control a game.

#### Scenario: Unauthenticated user opens an Admin game
- **WHEN** an unauthenticated user tries to access Admin game controls
- **THEN** the system shows the organizer login flow and does not expose game controls

#### Scenario: Authenticated organizer creates a game
- **WHEN** an authenticated organizer creates a new game from Admin
- **THEN** the system creates a lobby with a unique room code and shows that code in Admin

### Requirement: Admin mobile omits QR and TV controls

The Admin mobile entry SHALL allow a game to be prepared and controlled without a QR code or a TV screen.

#### Scenario: Admin prepares a mobile game
- **WHEN** the organizer creates a lobby from `/admin/mobile`
- **THEN** the system shows the room code and connected players without rendering a QR join panel and without opening or offering a TV screen

#### Scenario: Admin controls a started game
- **WHEN** the organizer starts or controls a game from `/admin/mobile`
- **THEN** the system provides the existing playlist, playback, pause, reveal and draw controls without requiring the TV screen view

### Requirement: Join QR is generated locally

The system SHALL generate the join QR in the client without sending the room code to an external service.

#### Scenario: TV screen renders the QR
- **WHEN** the TV screen is displayed
- **THEN** the QR is drawn by code served by the application and no request to a third-party QR service is made

### Requirement: SmartTV has its own entry URL
The system SHALL expose a SmartTV entry URL (`/smarttv`) that renders the TV pairing and control experience when opened directly, without requiring organizer authentication on the device.

#### Scenario: TV opens SmartTV URL
- **WHEN** a TV opens `/smarttv` with no active pairing
- **THEN** the system renders a pairing code and no login

#### Scenario: Paired TV opens SmartTV URL
- **WHEN** a TV already paired to an active game opens `/smarttv`
- **THEN** the system renders that game's TV view with controls

### Requirement: TV screen shows the game with a join QR

The TV screen SHALL show the connected players, the revealed song and a QR code that points to the Player URL with the room code. The Admin PC entry SHALL NOT open a TV screen window when a game is created; the TV screen is obtained by launching a linked SmartTV from the control panel or by opening `/smarttv` on any browser window or device and pairing it with “Monitor a la SmartTV”.

#### Scenario: Organizer creates a game from Admin PC
- **WHEN** the organizer creates a lobby from `/admin`
- **THEN** the system does not open any additional window and the Admin view offers “Monitor en aquesta pantalla” and “Monitor a la SmartTV”

#### Scenario: Paired TV shows the join QR
- **WHEN** a screen opened at `/smarttv` is paired to a game in the lobby
- **THEN** it shows a QR whose target is `/player?room=<room code>` on the public origin

#### Scenario: TV screen is opened on another device
- **WHEN** the TV screen URL is opened on a different device
- **THEN** it shows the same live game state without requiring organizer authentication

### Requirement: Admin pairs a TV from the control panel
The Admin PC entry SHALL offer a “Monitor en aquesta pantalla” control in the game control panel that opens a new SmartTV tab already linked to the current game, and both Admin PC and Admin mobile entries SHALL offer a “Monitor a la SmartTV” control that lets the organizer type the pairing code shown by a TV. The panel SHALL NOT offer an “Obrir pantalla” control.

#### Scenario: Organizer launches a linked SmartTV from Admin PC
- **WHEN** the organizer presses “Monitor en aquesta pantalla” on `/admin`
- **THEN** a new tab opens and shows the game's TV view without the organizer typing any code

#### Scenario: Organizer pairs a TV from Admin PC
- **WHEN** the organizer types a valid pairing code in “Monitor a la SmartTV” on `/admin`
- **THEN** the system confirms the pairing and the TV shows the game

#### Scenario: Organizer pairs a TV from Admin mobile
- **WHEN** the organizer types a valid pairing code in “Monitor a la SmartTV” on `/admin/mobile`
- **THEN** the system confirms the pairing, and “Monitor en aquesta pantalla” is not offered

#### Scenario: No control to open the screen window
- **WHEN** the organizer opens the game control panel on Admin PC
- **THEN** there is no “Obrir pantalla” control
