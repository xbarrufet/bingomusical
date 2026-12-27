# pwa-installation Specification

## Purpose

Fa que les experiències Admin mòbil i Player es puguin instal·lar i utilitzar com a PWA des dels seus punts d’entrada, mantenint una interfície usable en mòbil i dades de partida actualitzades.

## Requirements

### Requirement: Admin mobile and Player are independently installable

The system SHALL provide two install manifests, one for Admin mobile and one for Player, with distinct application names, icons and start URLs. Admin PC SHALL NOT be offered as an installable application.

#### Scenario: User installs Admin mobile
- **WHEN** a user installs the application from `/admin/mobile`
- **THEN** the installed application opens `/admin/mobile` with Admin branding

#### Scenario: User installs Player
- **WHEN** a user installs the application from `/player`
- **THEN** the installed application opens `/player` with Player branding

#### Scenario: Admin PC has no install manifest
- **WHEN** the page is opened at `/admin`
- **THEN** it does not reference an install manifest

### Requirement: Mobile views remain usable without horizontal overflow

The Admin and Player experiences SHALL adapt their layout and controls to common mobile viewport widths without requiring desktop-only navigation.

#### Scenario: Player opens the join form on a mobile viewport
- **WHEN** the Player URL is opened on a narrow mobile viewport
- **THEN** the name and room-code form is readable, usable and does not overflow horizontally

#### Scenario: Admin controls a game on a mobile viewport
- **WHEN** `/admin/mobile` is opened on a narrow mobile viewport
- **THEN** the room code, participants and game controls remain accessible without requiring the TV screen view

### Requirement: Live game API responses are not served stale by the PWA cache

The PWA runtime SHALL keep game, participant, heartbeat, mark and control requests connected to the live server state rather than serving an outdated cached response.

#### Scenario: Player polls while the game changes
- **WHEN** the organizer starts the game or draws a new song while a Player client is open
- **THEN** the next Player refresh observes the current server state

#### Scenario: Player temporarily loses network access
- **WHEN** a Player request cannot reach the server
- **THEN** the interface keeps the last usable local view and shows a recoverable connection state without falsely presenting stale data as synchronized
