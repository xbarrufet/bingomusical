## ADDED Requirements

### Requirement: Franja inferior de Hitster Hits
A Hitster Hits, un cop la ronda està revelada i la cançó té lletra, la lletra SHALL ocupar tota la franja inferior de la TV en lloc de la informació de la solució. Sense lletra, la franja mostra la informació de la solució.

#### Scenario: Ronda revelada amb lletra
- **WHEN** es revela una ronda de Hitster Hits i la cançó té lletra
- **THEN** la franja inferior mostra la lletra, sense desbordar-la ni alterar les alçades

#### Scenario: Ronda sense revelar
- **WHEN** la ronda de Hitster Hits és `answering`
- **THEN** la franja inferior no mostra lletra

#### Scenario: Cançó sense lletra
- **WHEN** la ronda de Hitster Hits es revela i la cançó no té lletra
- **THEN** la franja inferior mostra la informació de la solució

### Requirement: Swap d'informació i lletra a Hitster BSO
A Hitster BSO, un cop la ronda està revelada, la franja inferior de la TV SHALL oferir un botó de swap que alterna el panell d'informació de la pel·lícula o sèrie amb el panell de lletra; el botó és inactiu si la cançó no té lletra. En revelar, es mostra el panell d'informació.

#### Scenario: Panell per defecte
- **WHEN** es revela una ronda de Hitster BSO amb lletra
- **THEN** la franja mostra la informació de la pel·lícula o sèrie i el botó de swap

#### Scenario: Swap a la lletra
- **WHEN** l'usuari prem el swap amb la informació visible
- **THEN** la franja mostra la lletra, amb el vers actiu il·luminat si té temps

#### Scenario: Swap a la informació
- **WHEN** l'usuari prem el swap amb la lletra visible
- **THEN** la franja torna a mostrar la informació

#### Scenario: Nova ronda
- **WHEN** comença una ronda nova
- **THEN** el panell torna a ser el d'informació

#### Scenario: Cançó sense lletra
- **WHEN** la ronda de Hitster BSO es revela i la cançó no té lletra
- **THEN** la franja mostra la informació i el botó de swap es veu inactiu
