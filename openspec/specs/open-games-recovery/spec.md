# open-games-recovery Specification

## Purpose

Llistat, recuperació i tancament de les partides obertes d’un organitzador des de la pantalla d’inici, perquè no es perdin si es tanca la finestra.

## Requirements

### Requirement: Llistat de partides obertes
La pantalla d'inici SHALL mostrar a l'organitzador autenticat les seves partides iniciades (estat `playing`), amb data i hora de creació, nombre de jugadors i nombre de cançons reproduïdes. Les partides en `lobby` (no iniciades) i les tancades NO SHALL aparèixer.

#### Scenario: Hi ha partides obertes
- **WHEN** l'organitzador autenticat obre l'inici i té partides en `playing`
- **THEN** es mostra una targeta per partida amb el codi de sala, la data i hora de creació, els jugadors i les cançons reproduïdes

#### Scenario: Cap partida oberta
- **WHEN** no té cap partida en `playing`, encara que tingui sales en `lobby`
- **THEN** no es mostra la secció de partides obertes

#### Scenario: Sense sessió
- **WHEN** l'usuari no està autenticat
- **THEN** no es mostra cap llistat

#### Scenario: Partides d'altres organitzadors
- **WHEN** existeixen partides d'un altre amfitrió
- **THEN** no apareixen al llistat

### Requirement: Recuperar una partida
Cada partida del llistat SHALL oferir un botó per recuperar-la, que porta directament a la pantalla de control d'aquesta partida. Una partida que no s'ha iniciat NO SHALL poder-se recuperar.

#### Scenario: Partida en preparació
- **WHEN** una sala està en `lobby`
- **THEN** no apareix al llistat i no es pot recuperar des de l'inici

#### Scenario: Partida en joc
- **WHEN** l'organitzador recupera una partida en `playing`
- **THEN** navega directament a la pantalla de control d'aquesta partida

### Requirement: Tancar una partida oberta
Cada partida oberta SHALL oferir un botó per tancar-la.

#### Scenario: Tancament
- **WHEN** l'organitzador tanca una partida
- **THEN** desapareix del llistat i no es pot tornar a recuperar

#### Scenario: Sense historial
- **WHEN** una partida està tancada
- **THEN** no es mostra enlloc a la interfície
