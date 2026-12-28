# bingo-card-presentation Specification

## Purpose

Defineix una presentació de cartró de bingo musical identificable, llegible i adaptada a mòbil, basada en la referència visual proporcionada i conservant el comportament interactiu actual.

## Requirements

### Requirement: El cartró mostra una capçalera identificable

La vista del jugador SHALL mostrar a la part superior el text `BINGO MUSICAL - CARTRÓ [nom jugador]`, substituint `[nom jugador]` pel nom del jugador de la partida.

#### Scenario: Capçalera amb nom del jugador
- **WHEN** un jugador obre el seu cartró
- **THEN** veu el text `BINGO MUSICAL - CARTRÓ ` seguit del seu nom exacte

### Requirement: El cartró segueix el disseny visual de la mostra

La vista SHALL presentar el cartró com una peça visual emmarcada, amb capçalera destacada i una graella de 5×5 cel·les llegibles, mantenint una jerarquia visual coherent amb `carto_sample.png`.

#### Scenario: Presentació del cartró
- **WHEN** el cartró es renderitza
- **THEN** mostra una capçalera, un contenidor emmarcat i una graella de 5×5 sense desbordament horitzontal en una pantalla mòbil

### Requirement: Les cel·les conserven el contingut i el marcatge

Cada cel·la SHALL continuar mostrant la informació del tema assignat, la casella central SHALL ser lliure, i les cel·les de tema SHALL permetre alternar l’estat marcat manualment.

#### Scenario: Marcar una cançó
- **WHEN** el jugador toca una cel·la de tema
- **THEN** la cel·la canvia al seu estil marcat i, en tornar-la a tocar, recupera l’estil no marcat

#### Scenario: Casella lliure central
- **WHEN** el jugador obre el cartró
- **THEN** la cel·la central apareix com a casella lliure, queda marcada visualment i no es pot alternar com una cançó
