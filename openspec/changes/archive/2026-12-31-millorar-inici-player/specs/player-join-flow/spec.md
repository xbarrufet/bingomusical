# Spec Delta

## MODIFIED Requirements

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

### Requirement: Player entry uses two clear stages
The Player join screen SHALL present room entry as one direct action without a multi-step progress indicator. It SHALL retain the room-code and player-name fields and use the Bingo Musical logo and Momo Trust Display for the title.

#### Scenario: Player opens the join form
- **WHEN** the player opens `/player` before joining
- **THEN** the join form asks for both room code and player name, shows no progress indicator, and uses the Bingo Musical logo and Momo Trust Display title

#### Scenario: Player enters the lobby
- **WHEN** the player submits valid room and name data
- **THEN** the waiting screen shows the player as inside the room and keeps the existing connected/waiting status
