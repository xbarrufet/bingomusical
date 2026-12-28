# Spec Delta

## ADDED Requirements

### Requirement: SmartTV has its own entry URL
The system SHALL expose a SmartTV entry URL (`/smarttv`) that renders the TV pairing and control experience when opened directly, without requiring organizer authentication on the device.

#### Scenario: TV opens SmartTV URL
- **WHEN** a TV opens `/smarttv` with no active pairing
- **THEN** the system renders a pairing code and no login

#### Scenario: Paired TV opens SmartTV URL
- **WHEN** a TV already paired to an active game opens `/smarttv`
- **THEN** the system renders that game's TV view with controls

### Requirement: Admin offers to pair a TV
The Admin PC and Admin mobile entries SHALL offer a “Vincular TV” control in the game control panel, next to the existing control to open the TV screen, that lets the organizer type the pairing code shown by a TV.

#### Scenario: Organizer pairs a TV from Admin PC
- **WHEN** the organizer types a valid pairing code in “Vincular TV” on `/admin`
- **THEN** the system confirms the pairing and the TV shows the game

#### Scenario: Organizer pairs a TV from Admin mobile
- **WHEN** the organizer types a valid pairing code in “Vincular TV” on `/admin/mobile`
- **THEN** the system confirms the pairing without requiring the TV screen popup

#### Scenario: Existing TV screen control is kept
- **WHEN** the organizer opens the game control panel on Admin PC
- **THEN** the control to open the public TV screen is still available alongside “Vincular TV”
