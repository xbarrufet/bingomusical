# Spec Delta

## Purpose

Defineix una consola d’administració coherent per a Bingo, Descobriment, Hitster i Karaoke, amb una presentació comuna de la partida i espais per als controls particulars de cada joc.

## ADDED Requirements

### Requirement: Marc comú de la consola d’administració
Les consoles de Bingo, Descobriment, Hitster i Karaoke SHALL mostrar la informació de la cançó actual i els controls «Pausa» i «Següent» amb el mateix contingut, estructura i estil, generats per un component compartit. La fitxa SHALL situar el número a la dreta, i SHALL mostrar l’any sota el títol i l’artista quan estigui disponible. Les dades SHALL incloure portada quan n’hi hagi, títol i artista. La capçalera de sala i els controls compartits de TV, dispositiu i finalització també SHALL conservar una presentació comuna.

El botó «Pausa» SHALL alternar amb «Play» quan la partida estigui pausada i reprendre l’acció de reproducció pròpia de cada joc. A Hitster, pausar SHALL congelar el temporitzador de la pregunta i reprendre SHALL conservar el temps que quedava.

#### Scenario: Fitxa i pausa comunes de Bingo
- **WHEN** l’organitzador obre l’administració de Bingo amb una cançó actual
- **THEN** la zona comuna mostra portada disponible, títol, artista, any disponible, «Pausa» i «Següent»

#### Scenario: Fitxa i pausa comunes de Hitster
- **WHEN** l’organitzador obre l’administració de Hitster amb una ronda actual
- **THEN** la zona comuna mostra portada disponible, títol, artista, any disponible, «Pausa» i el mateix botó «Següent»

#### Scenario: Fitxa i pausa comunes de Karaoke
- **WHEN** l’organitzador obre la consola de Karaoke amb una cançó actual
- **THEN** la zona comuna mostra portada disponible, títol, artista, any disponible, «Pausa» i el mateix botó «Següent»

#### Scenario: Sense cançó actual
- **WHEN** s’obre qualsevol consola abans de tenir una cançó actual
- **THEN** la fitxa comuna conserva la mateixa estructura i mostra l’estat buit, i «Següent» queda habilitat segons les regles del joc

### Requirement: L’acció principal conserva el comportament del joc
L’acció principal de cada consola SHALL mostrar una etiqueta, disponibilitat i resultat adequats al joc i al seu estat, i SHALL executar l’acció pròpia d’avançar l’activitat.

#### Scenario: Avançar Bingo o Descobriment
- **WHEN** l’organitzador prem «Següent» en una partida de Bingo o Descobriment
- **THEN** s’extreu i es reprodueix la cançó següent segons les regles del joc

#### Scenario: Avançar Hitster
- **WHEN** l’organitzador prem «Següent» en una partida Hitster
- **THEN** s’inicia una pregunta o es continua a la pregunta següent d’acord amb l’estat de la ronda

#### Scenario: Avançar Karaoke
- **WHEN** l’organitzador prem «Següent» i la cua de Karaoke conté una petició reproduïble
- **THEN** es reprodueix la següent cançó de la cua

### Requirement: Cada joc conserva els seus controls específics
Les dades i el botó compartits SHALL aparèixer abans dels controls particulars. Cada joc SHALL mantenir sota aquesta zona la pregunta, temporitzador, revelació i controls que li corresponen.

#### Scenario: Controls de Bingo i Descobriment
- **WHEN** s’administra una partida de Bingo o Descobriment
- **THEN** es poden revelar cançons i controlar-ne la reproducció, i es mostra l’historial corresponent

#### Scenario: Controls de Hitster
- **WHEN** s’administra una partida Hitster
- **THEN** es mostra el temporitzador, la pregunta i les respostes, amb validació i revisió de dades quan correspongui al tipus Hitster

#### Scenario: Fitxa de Hitster
- **WHEN** hi ha una ronda Hitster activa
- **THEN** sota la fitxa comuna es mostren el temps restant, la pregunta i les respostes, amb validació i revisió de dades quan correspongui; «Pausa» congela el rellotge i «Play» el reprèn amb el temps que quedava

#### Scenario: Fitxa de Bingo
- **WHEN** hi ha una cançó extreta en una partida de Bingo
- **THEN** sota la fitxa comuna es mostren «Revela» i l’historial de cançons, i el control comú alterna entre «Pausa» i «Play»

#### Scenario: Controls de Karaoke
- **WHEN** s’administra una sessió de Karaoke
- **THEN** es mantenen la cerca, la cua, la gestió de peticions i l’ajust de sincronització de la lletra
