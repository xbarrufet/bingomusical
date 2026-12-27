# festive-screens Specification

## Purpose

Aspecte visual festiu de les pantalles de control, jugador i TV: fons de marca, llegibilitat i estil de panells coherent amb l’inici.

## Requirements

### Requirement: Fons de marca a control, jugador i TV
Les pantalles de control (preparació i control de partida), jugador (entrada, espera i cartró) i TV SHALL mostrar la imatge de fons de la marca, `bingo_background.jpeg`, ocupant tota la finestra i fixa en fer scroll.

#### Scenario: Pantalla de control
- **WHEN** l'organitzador obre la preparació de sala o el control de partida
- **THEN** es veu la imatge de fons de la marca darrere dels panells

#### Scenario: Pantalla de jugador
- **WHEN** un jugador obre l'entrada a la sala o la pantalla d'espera
- **THEN** es veu la imatge de fons de la marca

#### Scenario: Pantalla de TV
- **WHEN** es mostra la pantalla de TV
- **THEN** es veu la imatge de fons de la marca ocupant tota la pantalla

### Requirement: Llegibilitat sobre la imatge
Cada pantalla amb imatge de fons SHALL aplicar-hi una capa fosca i panells amb fons prou opac perquè el text es llegeixi sense esforç.

#### Scenario: Text sobre panells
- **WHEN** es mostra text sobre un panell
- **THEN** el contrast entre text i fons és d'almenys 4,5:1

#### Scenario: Text a la TV
- **WHEN** es mostra la pantalla de TV
- **THEN** el text principal manté un contrast d'almenys 7:1

### Requirement: El cartró del jugador no perd llegibilitat
El cartró SHALL continuar ocupant la pantalla i les seves caselles SHALL mantenir un fons opac, de manera que la imatge de fons no interfereixi amb el contingut de les caselles.

#### Scenario: Cartró amb fons de marca
- **WHEN** el jugador veu el seu cartró
- **THEN** la graella i les caselles es mostren sobre fons opac, sense que la imatge de fons es transparenti pel contingut

### Requirement: Estil coherent amb la pantalla d'inici
Les pantalles de control, jugador i TV SHALL compartir amb la pantalla d'inici la paleta (accent llima sobre fons fosc) i l'estil de panells.

#### Scenario: Panells
- **WHEN** es mostra un panell a control, jugador o TV
- **THEN** té fons fosc translúcid, vora subtil i cantonades arrodonides, com a la pantalla d'inici

### Requirement: Imatge disponible sense connexió
La imatge de fons SHALL estar al precache dels service workers d'administració i jugador.

#### Scenario: Sense xarxa
- **WHEN** l'app instal·lada s'obre sense connexió després d'una visita prèvia
- **THEN** el fons es mostra igualment
