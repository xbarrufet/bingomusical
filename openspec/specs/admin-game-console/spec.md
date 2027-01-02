# admin-game-console Specification

## Purpose

Defineix una consola d’administració coherent per a Bingo, Descobriment i Hitster, amb una presentació comuna de la partida i espais per als controls particulars de cada joc.

## Requirements

### Requirement: Pausa i represa des del control comú
El control comú SHALL alternar entre «Pausa» i «Play» i executar la pausa o represa pròpia del joc.

#### Scenario: Pausar i reprendre Hitster
- **WHEN** l’organitzador pausa una ronda Hitster activa i després la reprèn
- **THEN** el rellotge queda congelat durant la pausa i continua amb el temps que quedava

### Requirement: Marc comú de la consola de Bingo, Descobriment i Hitster
Les consoles de Bingo, Descobriment i Hitster SHALL presentar la fitxa de cançó i els controls «Pausa» i «Següent» amb contingut, estructura i estil idèntics, generats per un component comú. La fitxa posa el número a la dreta i l’any sota el títol i l’artista quan estan disponibles. La capçalera i els controls de TV, dispositiu i finalització també comparteixen presentació.

#### Scenario: Fitxa i pausa comunes de Bingo
- **WHEN** l’organitzador obre l’administració de Bingo amb una cançó actual
- **THEN** la zona comuna mostra portada disponible, títol, artista, any disponible, número, «Pausa» i «Següent»

#### Scenario: Fitxa i pausa comunes de Hitster
- **WHEN** l’organitzador obre l’administració de Hitster amb una ronda actual
- **THEN** la zona comuna mostra portada disponible, títol, artista, any disponible, número, «Pausa» i el mateix botó «Següent»

#### Scenario: Consola sense cançó actual
- **WHEN** s’obre qualsevol consola abans de tenir una cançó actual
- **THEN** la fitxa comuna conserva l’estat buit i «Següent» queda habilitat segons les regles del joc

### Requirement: L’acció principal de Bingo, Descobriment i Hitster
El control «Següent» SHALL executar l’acció d’avançar pròpia del joc i SHALL quedar disponible segons l’estat de la partida.

#### Scenario: Avançar Bingo o Descobriment
- **WHEN** l’organitzador prem «Següent» en una partida de Bingo o Descobriment
- **THEN** s’extreu i es reprodueix la cançó següent segons les regles del joc

#### Scenario: Avançar Hitster
- **WHEN** l’organitzador prem «Següent» en una partida Hitster
- **THEN** s’inicia una pregunta o es continua a la pregunta següent d’acord amb l’estat de la ronda

### Requirement: Controls específics de Bingo, Descobriment i Hitster
La fitxa i els controls comuns SHALL aparèixer abans dels controls particulars. Cada joc SHALL mantenir sota aquesta zona la pregunta, temporitzador, revelació i controls que li corresponen.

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

### Requirement: Resum final de classificació a l'administració
Quan una partida finalitza, la pantalla de control SHALL mostrar-ne la classificació final sense requerir que l'organitzador torni a la pantalla d'inici.

#### Scenario: Finalització de Bingo o Descobriment
- **WHEN** s'acaba una partida Bingo o Descobriment
- **THEN** l'administració mostra els jugadors ordenats per caselles plenes, o només la llista de jugadors a Descobriment

#### Scenario: Finalització de Hitster
- **WHEN** s'acaba una partida Hitster
- **THEN** l'administració mostra els jugadors ordenats pel total d'encerts

#### Scenario: Finalització de Carrera
- **WHEN** s'acaba una partida Carrera
- **THEN** l'administració mostra els jugadors ordenats per puntuació descendent

### Requirement: Finalització manual de Carrera
El control d'administració de Carrera SHALL oferir l'acció «Finalitzar partida» amb confirmació mentre la partida és en joc.

#### Scenario: Confirmar finalització de Carrera
- **WHEN** l'organitzador confirma «Finalitzar partida» a Carrera
- **THEN** la partida passa a `finished` i l'administració mostra la classificació final

#### Scenario: Cancel·lar finalització de Carrera
- **WHEN** l'organitzador cancel·la la confirmació
- **THEN** la partida Carrera continua sense canvis
