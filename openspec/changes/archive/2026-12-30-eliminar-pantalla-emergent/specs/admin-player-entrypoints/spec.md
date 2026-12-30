## REMOVED Requirements

### Requirement: Admin PC opens a TV screen with a join QR
**Reason**: La finestra emergent de la pantalla s'elimina; la pantalla s'obté amb una pestanya SmartTV vinculada.
**Migration**: Prémer «Llençar SmartTV» al panell, o obrir `/smarttv` i escriure el codi a «Vincular TV».

### Requirement: Admin offers to pair a TV
**Reason**: Es reformula perquè el control per obrir la pantalla passa a ser «Llençar SmartTV».
**Migration**: Vegeu «Admin pairs a TV from the control panel».

## ADDED Requirements

### Requirement: TV screen shows the game with a join QR

The TV screen SHALL show the connected players, the revealed song and a QR code that points to the Player URL with the room code. The Admin PC entry SHALL NOT open a TV screen window when a game is created; the TV screen is obtained by launching a linked SmartTV from the control panel or by opening `/smarttv` on any browser window or device and pairing it with “Vincular TV”.

#### Scenario: Organizer creates a game from Admin PC
- **WHEN** the organizer creates a lobby from `/admin`
- **THEN** the system does not open any additional window and the Admin view offers “Llençar SmartTV” and “Vincular TV”

#### Scenario: Paired TV shows the join QR
- **WHEN** a screen opened at `/smarttv` is paired to a game in the lobby
- **THEN** it shows a QR whose target is `/player?room=<room code>` on the public origin

#### Scenario: TV screen is opened on another device
- **WHEN** the TV screen URL is opened on a different device
- **THEN** it shows the same live game state without requiring organizer authentication

### Requirement: Admin pairs a TV from the control panel
The Admin PC entry SHALL offer a “Llençar SmartTV” control in the game control panel that opens a new SmartTV tab already linked to the current game, and both Admin PC and Admin mobile entries SHALL offer a “Vincular TV” control that lets the organizer type the pairing code shown by a TV. The panel SHALL NOT offer an “Obrir pantalla” control.

#### Scenario: Organizer launches a linked SmartTV from Admin PC
- **WHEN** the organizer presses “Llençar SmartTV” on `/admin`
- **THEN** a new tab opens and shows the game's TV view without the organizer typing any code

#### Scenario: Organizer pairs a TV from Admin PC
- **WHEN** the organizer types a valid pairing code in “Vincular TV” on `/admin`
- **THEN** the system confirms the pairing and the TV shows the game

#### Scenario: Organizer pairs a TV from Admin mobile
- **WHEN** the organizer types a valid pairing code in “Vincular TV” on `/admin/mobile`
- **THEN** the system confirms the pairing, and “Llençar SmartTV” is not offered

#### Scenario: No control to open the screen window
- **WHEN** the organizer opens the game control panel on Admin PC
- **THEN** there is no “Obrir pantalla” control
