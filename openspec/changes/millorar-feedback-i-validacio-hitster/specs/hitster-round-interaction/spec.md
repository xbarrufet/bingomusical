# Spec Delta

## Purpose

Fa més entenedor el cicle de preparació de les rondes Hitster i garanteix que les respostes d’any siguin dades numèriques vàlides i consistents entre jugador, servidor, administració i TV.

## ADDED Requirements

### Requirement: Feedback de preparació de ronda
Quan una ronda Hitster s’està preparant, administració i TV SHALL mostrar un estat explícit que indiqui que la cançó s’està preparant i SHALL evitar presentar-la com una ronda disponible.

#### Scenario: Preparació en curs
- **WHEN** l’organitzador inicia una ronda i el sistema encara consulta o valida la cançó
- **THEN** administració i TV mostren un missatge de preparació visible, com ara «Preparant la cançó…»

#### Scenario: Ronda preparada
- **WHEN** la preparació acaba correctament
- **THEN** administració i TV deixen de mostrar el missatge de preparació i mostren la pregunta i el compte enrere de la ronda

#### Scenario: Preparació fallida
- **WHEN** no es pot preparar cap candidata vàlida
- **THEN** administració mostra l’error de preparació i TV deixa de mostrar l’estat de preparació sense inventar una pregunta activa

#### Scenario: Actualització durant la preparació
- **WHEN** Admin o TV consulta l’estat de la partida mentre la preparació està en curs
- **THEN** rep l’estat de preparació actual i no un estat buit o ambigu

### Requirement: Entrada numèrica per a preguntes d’any
Les preguntes Hitster que demanen un any SHALL acceptar únicament una cadena formada per dígits, amb el nombre de dígits que correspongui al tipus de pregunta.

#### Scenario: Any exacte vàlid
- **WHEN** el jugador respon una pregunta d’any exacte amb quatre dígits
- **THEN** el servidor accepta l’entrada per a la validació de l’any

#### Scenario: Any amb marge vàlid
- **WHEN** el jugador respon una pregunta d’any amb marge amb un enter escrit només amb dígits
- **THEN** el servidor valida l’any segons el marge de la pregunta

#### Scenario: Entrada no numèrica
- **WHEN** el jugador envia lletres, símbols, espais interns, decimals o notació científica en una pregunta d’any
- **THEN** el servidor rebutja l’entrada com a resposta d’any no vàlida

#### Scenario: Control de jugador
- **WHEN** es mostra una pregunta d’any al jugador
- **THEN** el control d’entrada indica teclat numèric i limita l’entrada al format numèric requerit
