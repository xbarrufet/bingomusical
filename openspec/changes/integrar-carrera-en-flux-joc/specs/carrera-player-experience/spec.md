# Spec Delta

## Purpose

Defineix la interacció de Carrera al mòbil del jugador, incloent-hi el polsador ràpid i el marcador compartit durant la partida.

## ADDED Requirements

### Requirement: El polsador de Carrera respon a l’inici del contacte
El Player SHALL enviar la petició de polsador en iniciar el contacte amb el control, sense esperar que s’acabi un clic.

#### Scenario: Jugador prem el polsador
- **WHEN** el jugador inicia el contacte amb el polsador de Carrera
- **THEN** el Player envia immediatament la petició de resposta i evita que un mateix contacte l’enviï dues vegades

#### Scenario: Jugador toca el polsador en un mòbil
- **WHEN** el jugador toca el polsador amb pantalla tàctil
- **THEN** la petició s’envia en començar el toc sense esperar l’esdeveniment `click`

### Requirement: La puntuació de Carrera és visible al Player
Durant una partida Carrera, el Player SHALL mostrar a la part superior la puntuació acumulada de cada jugador i actualitzar-la amb l’estat compartit de la partida.

#### Scenario: Jugador obre la partida
- **WHEN** el jugador és dins d’una partida Carrera
- **THEN** veu a la part superior el nom i la puntuació de cada jugador

#### Scenario: Canvia una puntuació
- **WHEN** l’administrador valida una resposta correcta
- **THEN** el marcador del Player s’actualitza en directe amb la nova puntuació

#### Scenario: Jugador es reconnecta
- **WHEN** el Player recupera la connexió durant una partida
- **THEN** mostra el marcador actual abans de permetre una nova resposta
