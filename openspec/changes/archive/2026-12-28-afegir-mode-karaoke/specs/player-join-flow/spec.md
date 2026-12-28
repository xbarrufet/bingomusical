## ADDED Requirements

### Requirement: Pantalla de Karaoke del jugador
Un jugador que entra a una sala de Karaoke SHALL veure la pantalla de Karaoke en lloc del cartró: el camp de cerca amb candidats, la cua i la seva petició pendent amb l'acció «Cancel·la». L'entrada SHALL ser igual que a qualsevol sala: codi, QR o enllaç, més el nom.

#### Scenario: Entrar amb el codi
- **WHEN** un jugador entra el codi d'una sala de Karaoke i el seu nom
- **THEN** veu la pantalla de Karaoke amb la cerca i la cua

#### Scenario: Entrar amb el QR
- **WHEN** un jugador escaneja el QR de la sala de Karaoke
- **THEN** entra a la mateixa pantalla de Karaoke

#### Scenario: Triar i enviar
- **WHEN** el jugador selecciona un candidat amb lletra
- **THEN** la cançó s'afegeix a la cua amb el seu nom i la veu a la llista

#### Scenario: Cançó sense lletra
- **WHEN** el jugador selecciona un candidat sense lletra
- **THEN** veu un missatge que no es pot afegir i la cua no canvia

#### Scenario: Ja té una petició
- **WHEN** el jugador ja té una petició a la cua
- **THEN** la cerca no pot afegir-ne cap més fins que la cancel·li o comenci a sonar

#### Scenario: Sessió finalitzada
- **WHEN** l'organitzador finalitza la sessió
- **THEN** el jugador veu que la sessió ha acabat
