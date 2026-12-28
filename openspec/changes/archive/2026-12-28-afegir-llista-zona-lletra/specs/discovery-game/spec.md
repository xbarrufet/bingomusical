## ADDED Requirements

### Requirement: Llista a la zona de la lletra de la TV
Si `playlistDisplay.show` és cert, la pantalla de TV d'una partida `discovery` SHALL mostrar la llista de cançons (`número - títol - intèrpret`, ordenada per número) a la zona de la lletra, aplicant `onlyDiscovered` igual que la llista del QR. Quan hi ha lletra per mostrar, la llista SHALL desaparèixer i en el seu lloc es mostra la lletra; quan la lletra deixa de mostrar-se, la llista SHALL tornar.

#### Scenario: Sense lletra
- **WHEN** `show` és cert i no hi ha lletra per mostrar (lletra desactivada, abans de revelar amb mode `after-reveal`, o cançó sense lletra)
- **THEN** la zona de la lletra mostra la llista de cançons

#### Scenario: Apareix la lletra
- **WHEN** hi ha lletra per mostrar
- **THEN** la llista no es veu i es mostra la lletra

#### Scenario: La lletra deixa de mostrar-se
- **WHEN** s'extreu la cançó següent i encara no n'hi ha lletra per mostrar
- **THEN** la zona torna a mostrar la llista

#### Scenario: Només descobertes
- **WHEN** `onlyDiscovered` és cert
- **THEN** la llista de la zona només conté les cançons revelades, i mostra «Encara no s'ha descobert cap cançó» si cap ho està

#### Scenario: Playlist oculta
- **WHEN** `show` és fals
- **THEN** la zona de la lletra no mostra cap llista
