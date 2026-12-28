# Spec Delta

## MODIFIED Requirements

### Requirement: Pantalla de TV de descobriment
La pantalla de TV d'una partida `discovery` SHALL mostrar la cançó actual i, si la llista de cançons no és visible, l'historial de les ja revelades, i la lletra segons la configuració, amb el QR de la llista (si `show` és cert) i sense llista de jugadors. Amb la llista visible, sota el QR només es mostra el recompte de cançons descobertes.

#### Scenario: Cançó sense revelar
- **WHEN** sona una cançó no revelada
- **THEN** la TV no mostra títol ni artista

#### Scenario: Cançó revelada
- **WHEN** l'organitzador la revela
- **THEN** la TV mostra títol, artista, any i portada, i l'afegeix a l'historial

#### Scenario: Llista visible
- **WHEN** `playlistDisplay.show` és cert
- **THEN** sota el QR només hi ha el recompte «Cançons descobertes · N de M» i no hi ha l'historial de cançons descobertes

## ADDED Requirements

### Requirement: La llista de la TV mostra totes les cançons
La llista de cançons de la zona de la lletra de la TV SHALL mostrar totes les cançons que li corresponen sense tallar-ne cap, adaptant la mida del text i el nombre de columnes a l'espai disponible.

#### Scenario: Llista llarga
- **WHEN** la playlist té moltes cançons (per exemple, 90)
- **THEN** la zona mostra les 90 cançons, sense que cap quedi tallada ni fora de la zona

#### Scenario: Canvi de mida de la pantalla
- **WHEN** la finestra de la pantalla de TV canvia de mida
- **THEN** la llista torna a ajustar-se perquè es vegin totes les cançons
