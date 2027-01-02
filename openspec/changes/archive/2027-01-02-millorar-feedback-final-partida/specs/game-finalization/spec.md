# Spec Delta

## MODIFIED Requirements

### Requirement: Finalitzar des de la pantalla de control
La pantalla de control de la partida, tant a l'administració web (PC) com a la mòbil, SHALL oferir un botó "Finalitzar partida" que, després de confirmar, passa la partida a `finished`. Aquesta acció SHALL estar disponible a Bingo, Descobriment, Hitster i Carrera mentre la partida és en joc.

#### Scenario: Botó visible
- **WHEN** l'organitzador és a la pantalla de control d'una partida en joc
- **THEN** veu el botó "Finalitzar partida"

#### Scenario: Confirmació
- **WHEN** l'organitzador prem "Finalitzar partida"
- **THEN** se li demana confirmació abans de fer res

#### Scenario: Cancel·lar
- **WHEN** no confirma
- **THEN** la partida continua en joc sense canvis

#### Scenario: Finalització
- **WHEN** confirma
- **THEN** la partida passa a `finished` i l'organitzador veu la classificació final al control

#### Scenario: Error en finalitzar
- **WHEN** el servidor respon amb error
- **THEN** es mostra el missatge, es manté el control i la partida no es dona per tancada

### Requirement: Efecte per a jugadors i TV
En finalitzar la partida, els jugadors i la pantalla de TV SHALL mostrar "Partida finalitzada"; la TV SHALL mostrar també la classificació final i l’acció «Nova partida».

#### Scenario: Jugadors i TV
- **WHEN** l'organitzador finalitza una partida
- **THEN** jugadors i TV mostren "Partida finalitzada" en el proper refresc

#### Scenario: Resultats a la TV
- **WHEN** una partida queda `finished`
- **THEN** la TV mostra la classificació final calculada amb les dades conservades de la partida

## ADDED Requirements

### Requirement: Finalització automàtica de Carrera
Una partida Carrera SHALL passar a `finished` quan arriba al límit configurat de punts o rondes, sense requerir una acció addicional de l'organitzador.

#### Scenario: Límit de punts
- **WHEN** una puntuació arriba al límit de punts configurat
- **THEN** la partida passa a `finished` i conserva les puntuacions finals

#### Scenario: Límit de rondes
- **WHEN** es completa el límit de rondes configurat
- **THEN** la partida passa a `finished` i conserva les puntuacions finals

### Requirement: Classificació final per joc
El sistema SHALL proporcionar una classificació final ordenada segons les regles del joc i SHALL mostrar tots els jugadors empatats al primer lloc com a guanyadors.

#### Scenario: Bingo
- **WHEN** finalitza una partida Bingo
- **THEN** la classificació ordena els jugadors pel nombre descendent de caselles del cartró corresponents a cançons sortides

#### Scenario: Descobriment
- **WHEN** finalitza una partida Descobriment
- **THEN** es mostra la llista de jugadors sense recompte ni guanyador destacat

#### Scenario: Hitster
- **WHEN** finalitza una partida Hitster
- **THEN** la classificació ordena els jugadors pel total descendent d'encerts

#### Scenario: Carrera
- **WHEN** finalitza una partida Carrera
- **THEN** la classificació ordena els jugadors per puntuació descendent

#### Scenario: Empat al primer lloc
- **WHEN** dos o més jugadors comparteixen la puntuació més alta en un joc amb puntuació
- **THEN** tots aquests jugadors es mostren com a guanyadors
