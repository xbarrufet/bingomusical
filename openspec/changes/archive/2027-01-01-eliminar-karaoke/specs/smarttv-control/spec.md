# Spec Delta

## MODIFIED Requirements

### Requirement: Smart TV can start an eligible lobby
Una Smart TV vinculada SHALL offer an action to start the current lobby when the game accepts players; activating it SHALL use the same start validation as the organizer and update the screen to the playing state.

#### Scenario: Start lobby from Smart TV
- **WHEN** a linked Smart TV shows a player-accepting game in `lobby` state
- **THEN** it shows `Començar partida`, and activating it starts the game and refreshes the screen

#### Scenario: Start action is unavailable for unsupported lobbies
- **WHEN** a linked Smart TV shows a discovery or already-playing game
- **THEN** it does not offer the lobby start action

## REMOVED Requirements

### Requirement: Control de Karaoke des de la TV
**Reason**: S'elimina Karaoke sencer, amb l'acció «Reprodueix» de la cua i la barra de controls pròpia.
**Migration**: La TV vinculada conserva els controls comuns (Començar, Pausa/Reprèn, Revela i Nova cançó o pregunta). L'acció `karaoke/play` deixa d'existir.
