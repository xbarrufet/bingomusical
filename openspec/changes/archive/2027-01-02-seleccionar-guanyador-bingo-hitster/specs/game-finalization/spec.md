# Spec Delta

## MODIFIED Requirements

### Requirement: Finalitzar des de la pantalla de control
La pantalla de control de la partida, tant a l'administració web (PC) com a la mòbil, SHALL oferir un botó "Finalitzar partida" que, després de confirmar, passa la partida a `finished`. Per a Bingo i Hitster, la confirmació SHALL permetre seleccionar el guanyador entre els participants abans de tancar.

#### Scenario: Botó visible
- **WHEN** l'organitzador és a la pantalla de control d'una partida en joc, al PC o al mòbil
- **THEN** veu el botó "Finalitzar partida"

#### Scenario: Confirmació
- **WHEN** l'organitzador prem "Finalitzar partida"
- **THEN** se li demana confirmació abans de fer res

#### Scenario: Selecció obligatòria per Bingo i Hitster
- **WHEN** l'organitzador inicia la finalització d'una partida Bingo o Hitster
- **THEN** veu un desplegable amb els participants i no pot confirmar fins que n'ha seleccionat un

#### Scenario: Finalització amb guanyador seleccionat
- **WHEN** l'organitzador confirma la finalització de Bingo o Hitster amb un participant seleccionat
- **THEN** la partida passa a `finished` i desa aquest participant com a guanyador

#### Scenario: Finalització
- **WHEN** l'organitzador confirma el tancament amb el flux corresponent al joc
- **THEN** la partida passa a `finished` i l'organitzador veu la classificació final al control

#### Scenario: Confirmació de finalització d'altres jocs
- **WHEN** l'organitzador inicia la finalització d'una partida Descobriment o Carrera
- **THEN** el flux de confirmació existent es manté sense exigir una selecció manual de guanyador

#### Scenario: Cancel·lar
- **WHEN** l'organitzador cancel·la el diàleg de finalització
- **THEN** la partida continua en joc sense canvis

#### Scenario: Error en finalitzar
- **WHEN** el servidor respon amb error
- **THEN** es mostra el missatge, es manté el control i la partida no es dona per tancada

## ADDED Requirements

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
