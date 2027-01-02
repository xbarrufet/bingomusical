# Spec Delta

## MODIFIED Requirements

### Requirement: Partida finalitzada
Quan la partida està `finished`, la vista de jugador autenticat SHALL rebre l’estat final i un `playerOutcome` autoritatiu (`winner` o `participant`) en la mateixa resposta. El player SHALL mostrar el missatge final a partir d’aquest resultat, sense inferir la victòria de puntuacions o classificacions.

#### Scenario: Jugador connectat quan es tanca
- **WHEN** l'organitzador tanca la partida mentre el jugador la té oberta
- **THEN** en el proper refresc la seva pantalla mostra "Partida finalitzada" i deixa de fer heartbeat

#### Scenario: Entrada a partida tancada
- **WHEN** un jugador intenta entrar (`join`) a una partida `finished`
- **THEN** respon 409 i es mostra "Partida finalitzada"

#### Scenario: Marcatge en partida tancada
- **WHEN** un jugador intenta marcar una casella d'una partida `finished`
- **THEN** respon 409

#### Scenario: Pantalla de TV
- **WHEN** la pantalla de TV consulta una partida `finished`
- **THEN** mostra "Partida finalitzada"

#### Scenario: Resposta final del guanyador
- **WHEN** un jugador consulta una partida `finished` amb el seu identificador
- **THEN** la mateixa resposta inclou `status: finished` i `playerOutcome: winner` si el servidor l’ha declarat guanyador

#### Scenario: Resposta final d’un altre participant
- **WHEN** un jugador consulta una partida `finished` amb el seu identificador i no ha guanyat
- **THEN** la mateixa resposta inclou `status: finished` i `playerOutcome: participant`

#### Scenario: Player mostra el resultat autoritatiu
- **WHEN** el player rep `status: finished` i `playerOutcome: winner`
- **THEN** mostra «Felicitats, has guanyat !!!!» i confeti; si rep `participant`, mostra el missatge final sense confeti

#### Scenario: Classificació final de Carrera
- **WHEN** un player de Carrera rep l’estat `finished`
- **THEN** la mateixa resposta inclou també la classificació final completa i el player la mostra

#### Scenario: Tornar a buscar una sala
- **WHEN** el player veu la pantalla final
- **THEN** el logo enllaça a l’entrada `/player` per buscar una altra sala
