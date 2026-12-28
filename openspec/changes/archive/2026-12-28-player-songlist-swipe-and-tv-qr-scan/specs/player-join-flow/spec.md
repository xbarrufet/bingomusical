## ADDED Requirements

### Requirement: Scanning a Discovery QR opens the song list
When the player scans, inside the app, a QR whose URL belongs to the application origin and whose room is a `discovery` game, the system SHALL open that game's song list instead of filling in the room code or showing that the game does not accept players. For a bingo game the existing behavior (filling in the room code) SHALL remain.

#### Scenario: Scan a Discovery song-list QR
- **WHEN** the player scans the TV's song-list QR of a `discovery` game
- **THEN** the app opens the song list alone, with no card button

#### Scenario: Scan join QR of a bingo game
- **WHEN** the player scans the QR of a bingo game
- **THEN** the room code is filled in as before
