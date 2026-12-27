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

### Requirement: Admin PC opens a TV screen with a join QR

The Admin PC entry SHALL open a TV screen when a game is created, showing the connected players, the revealed song and a QR code that points to the Player URL with the room code, and SHALL keep a visible control to open the screen again.

#### Scenario: Organizer creates a game from Admin PC
- **WHEN** the organizer creates a lobby from `/admin`
- **THEN** the system opens the TV screen showing a QR whose target is `/player?room=<room code>` on the public origin

#### Scenario: Browser blocks the automatic screen
- **WHEN** the browser blocks opening the TV screen automatically
- **THEN** the Admin view still shows an “Obrir pantalla” control that opens it

#### Scenario: TV screen is opened on another device
- **WHEN** the TV screen URL is opened on a different device
- **THEN** it shows the same live game state without requiring organizer authentication

### Requirement: Join QR is generated locally

The system SHALL generate the join QR in the client without sending the room code to an external service.

#### Scenario: TV screen renders the QR
- **WHEN** the TV screen is displayed
- **THEN** the QR is drawn by code served by the application and no request to a third-party QR service is made
