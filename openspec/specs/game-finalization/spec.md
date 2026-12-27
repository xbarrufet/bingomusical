# game-finalization Specification

## Purpose

Finalització d’una partida des de la pantalla de control, amb confirmació, aturada de la música i propagació a jugadors i TV.

## Requirements

### Requirement: Finalitzar des de la pantalla de control
La pantalla de control de la partida, tant a l'administració web (PC) com a la mòbil, SHALL oferir un botó "Finalitzar partida" que, després de confirmar, passa la partida a `finished`.

#### Scenario: Botó visible
- **WHEN** l'organitzador és a la pantalla de control d'una partida en joc, al PC o al mòbil
- **THEN** veu el botó "Finalitzar partida"

#### Scenario: Confirmació
- **WHEN** l'organitzador prem "Finalitzar partida"
- **THEN** se li demana confirmació abans de fer res

#### Scenario: Cancel·lar
- **WHEN** no confirma
- **THEN** la partida continua en joc sense canvis

#### Scenario: Finalització
- **WHEN** confirma
- **THEN** la partida passa a `finished` i l'organitzador torna a la pantalla d'inici

#### Scenario: Error en finalitzar
- **WHEN** el servidor respon amb error
- **THEN** es mostra el missatge, es manté el control i la partida no es dona per tancada

### Requirement: Aturar la música en finalitzar
En finalitzar una partida en joc, el sistema SHALL pausar la reproducció de Spotify de l'organitzador, sense que un error de Spotify impedeixi finalitzar la partida.

#### Scenario: Música sonant
- **WHEN** es finalitza una partida amb música sonant
- **THEN** la reproducció es pausa

#### Scenario: Spotify no respon
- **WHEN** Spotify falla o no hi ha cap dispositiu actiu
- **THEN** la partida es finalitza igualment

### Requirement: Detectar la finalització des d'un altre lloc
La pantalla de control SHALL detectar que la partida ha passat a `finished` mentre està oberta i sortir cap a l'inici.

#### Scenario: Tancada des de la llista
- **WHEN** la partida es tanca des de la llista de partides obertes o des d'un altre dispositiu
- **THEN** el control deixa de fer polling, mostra l'avís "Partida finalitzada" i torna a l'inici

### Requirement: Efecte per a jugadors i TV
En finalitzar la partida, els jugadors i la pantalla de TV SHALL mostrar "Partida finalitzada".

#### Scenario: Jugadors i TV
- **WHEN** l'organitzador finalitza la partida
- **THEN** jugadors i TV mostren "Partida finalitzada" en el proper refresc
