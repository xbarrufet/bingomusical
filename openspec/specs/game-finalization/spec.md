# game-finalization Specification

## Purpose

Finalització d’una partida des de la pantalla de control, amb confirmació, aturada de la música i propagació a jugadors i TV.

## Requirements

### Requirement: Finalitzar des de la pantalla de control
La pantalla de control de la partida, tant a l'administració web (PC) com a la mòbil, SHALL oferir un botó "Finalitzar partida" que, després de confirmar, passa la partida a `finished`. Aquesta acció SHALL estar disponible a Bingo, Descobriment, Hitster i Carrera mentre la partida és en joc. Per a Bingo i Hitster, la confirmació SHALL permetre seleccionar el guanyador entre els participants abans de tancar.

#### Scenario: Botó visible
- **WHEN** l'organitzador és a la pantalla de control d'una partida en joc, al PC o al mòbil
- **THEN** veu el botó "Finalitzar partida"

#### Scenario: Confirmació
- **WHEN** l'organitzador prem "Finalitzar partida"
- **THEN** se li demana confirmació abans de fer res

#### Scenario: Cancel·lar
- **WHEN** no confirma
- **THEN** la partida continua en joc sense canvis

#### Scenario: Selecció obligatòria per Bingo i Hitster
- **WHEN** l'organitzador inicia la finalització d'una partida Bingo o Hitster
- **THEN** veu un desplegable amb els participants i no pot confirmar fins que n'ha seleccionat un

#### Scenario: Finalització amb guanyador seleccionat
- **WHEN** l'organitzador confirma la finalització de Bingo o Hitster amb un participant seleccionat
- **THEN** la partida passa a `finished` i desa aquest participant com a guanyador

#### Scenario: Confirmació de finalització d'altres jocs
- **WHEN** l'organitzador inicia la finalització d'una partida Descobriment o Carrera
- **THEN** el flux de confirmació existent es manté sense exigir una selecció manual de guanyador

#### Scenario: Finalització
- **WHEN** confirma
- **THEN** la partida passa a `finished` i l'organitzador veu la classificació final al control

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
En finalitzar la partida, els jugadors i la pantalla de TV SHALL mostrar "Partida finalitzada"; la TV SHALL mostrar també la classificació final i l’acció «Nova partida».

#### Scenario: Jugadors i TV
- **WHEN** l'organitzador finalitza la partida
- **THEN** jugadors i TV mostren "Partida finalitzada" en el proper refresc

#### Scenario: Resultats a la TV
- **WHEN** una partida queda `finished`
- **THEN** la TV mostra la classificació final calculada amb les dades conservades de la partida

### Requirement: Finalització automàtica de Carrera
Una partida Carrera SHALL passar a `finished` quan arriba al límit configurat de punts o rondes, sense requerir una acció addicional de l'organitzador.

#### Scenario: Límit de punts
- **WHEN** una puntuació arriba al límit de punts configurat
- **THEN** la partida passa a `finished` i conserva les puntuacions finals

#### Scenario: Límit de rondes
- **WHEN** es completa el límit de rondes configurat
- **THEN** la partida passa a `finished` i conserva les puntuacions finals

### Requirement: Classificació final per joc
El sistema SHALL proporcionar una classificació final ordenada segons les regles del joc. A Bingo i Hitster, el guanyador triat per l'organitzador ocupa el primer lloc, i la resta s'ordena per encerts; a Descobriment només es mostra la llista de jugadors. A Carrera, la classificació s'ordena per puntuació descendent i tots els jugadors empatats al primer lloc són guanyadors.

#### Scenario: Bingo
- **WHEN** finalitza una partida Bingo
- **THEN** la classificació mostra primer el guanyador triat i ordena la resta pel nombre descendent de caselles del cartró corresponents a cançons sortides

#### Scenario: Descobriment
- **WHEN** finalitza una partida Descobriment
- **THEN** es mostra la llista de jugadors sense recompte ni guanyador destacat

#### Scenario: Hitster
- **WHEN** finalitza una partida Hitster
- **THEN** la classificació mostra primer el guanyador triat i ordena la resta pel total descendent d'encerts

#### Scenario: Carrera
- **WHEN** finalitza una partida Carrera
- **THEN** la classificació ordena els jugadors per puntuació descendent

#### Scenario: Empat al primer lloc de Carrera
- **WHEN** dos o més jugadors comparteixen la puntuació més alta a Carrera
- **THEN** tots aquests jugadors es mostren com a guanyadors

### Requirement: Classificació amb guanyador seleccionat
La classificació final de Bingo i Hitster SHALL mantenir els encerts i posar el guanyador seleccionat al primer lloc, destacat visualment, amb la resta ordenada per encerts descendents.

#### Scenario: Guanyador de Bingo
- **WHEN** s'ha finalitzat Bingo amb un guanyador triat per l'organitzador
- **THEN** el guanyador apareix primer amb un fons diferenciat, i els altres jugadors apareixen ordenats per nombre descendent de caselles encertades

#### Scenario: Guanyador de Hitster
- **WHEN** s'ha finalitzat Hitster amb un guanyador triat per l'organitzador
- **THEN** el guanyador apareix primer amb un fons diferenciat, i els altres jugadors apareixen ordenats pel total descendent d'encerts

#### Scenario: Puntuacions conservades
- **WHEN** es mostra la classificació de Bingo o Hitster amb un guanyador seleccionat
- **THEN** cada jugador conserva el recompte d'encerts calculat per les regles del joc, encara que el guanyador triat no tingui la puntuació més alta

#### Scenario: Carrera conserva el resultat actual
- **WHEN** es finalitza una partida Carrera
- **THEN** la classificació continua ordenada per puntuació descendent i el guanyador es determina per la puntuació més alta
