# Spec Delta

## Purpose

Separa l’experiència de l’organitzador i la del jugador en dos punts d’entrada independents, mantenint una partida compartida però amb navegació, permisos i contingut adequats a cada rol.

## ADDED Requirements

### Requirement: Admin and Player have separate entry URLs

The system SHALL expose an Admin entry URL and a Player entry URL that render the corresponding role experience when opened directly.

#### Scenario: Organizer opens Admin URL
- **WHEN** an organizer opens the Admin URL from a PC or mobile device
- **THEN** the system renders the organizer login or the authenticated Admin experience

#### Scenario: Player opens Player URL
- **WHEN** a participant opens the Player URL
- **THEN** the system renders the player join experience without requiring organizer authentication

### Requirement: Admin access remains organizer-protected

The system SHALL require a valid organizer session before allowing an Admin user to create or control a game.

#### Scenario: Unauthenticated user opens an Admin game
- **WHEN** an unauthenticated user tries to access Admin game controls
- **THEN** the system shows the organizer login flow and does not expose game controls

#### Scenario: Authenticated organizer creates a game
- **WHEN** an authenticated organizer creates a new game from Admin
- **THEN** the system creates a lobby with a unique room code and shows that code in Admin

### Requirement: Mobile Admin omits QR and TV controls

The Admin experience SHALL allow a game to be prepared and controlled without requiring a QR code or a TV screen.

#### Scenario: Admin prepares a mobile game
- **WHEN** the organizer creates a lobby from the Admin URL
- **THEN** the system shows the room code and connected players without rendering a QR join panel

#### Scenario: Admin controls a started game
- **WHEN** the organizer starts or controls a game from Admin
- **THEN** the system provides the existing playlist, playback, pause, reveal and draw controls without requiring the TV screen view
