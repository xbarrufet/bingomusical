## ADDED Requirements

### Requirement: Botó d'entrada a Karaoke
La portada SHALL mostrar un botó «Karaoke» al costat de «Nova partida» per a l'organitzador amb sessió i Spotify llestos. En prémer-lo es crea una sessió de Karaoke sense passar pel wizard.

#### Scenario: Botons de la portada
- **WHEN** l'organitzador té la sessió iniciada i Spotify connectat
- **THEN** la portada mostra «Nova partida» i «Karaoke» un al costat de l'altre

#### Scenario: Sense sessió o sense Spotify
- **WHEN** l'organitzador no té la sessió iniciada o no té Spotify connectat
- **THEN** «Karaoke» guia pels mateixos passos previs que «Nova partida»

#### Scenario: Pantalla estreta
- **WHEN** la portada es visualitza en un mòbil
- **THEN** els dos botons continuen visibles i accionables, un sota l'altre si cal
