# Spec Delta

## Purpose

Permet que cada participant entri a una sala des de la URL de Player amb el seu nom i el codi mostrat per l’organitzador, i que continuï fins al cartró interactiu quan la partida comença.

## ADDED Requirements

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

### Requirement: Player can join only an open lobby

The system SHALL allow new player registrations while a game is in its lobby state and SHALL reject new registrations after the game has started.

#### Scenario: Player joins before the game starts
- **WHEN** the game is a lobby and the player submits valid join data
- **THEN** the player appears in the Admin participant list and remains in the waiting state

#### Scenario: Player tries to join an active game
- **WHEN** the game is already playing and the submitted player is not an existing registered participant
- **THEN** the system rejects the join and explains that the game no longer accepts new players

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
