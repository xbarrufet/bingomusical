## ADDED Requirements

### Requirement: Partida finalitzada
Quan la partida està `finished`, el jugador SHALL veure el missatge "Partida finalitzada" i no SHALL poder-hi entrar ni marcar caselles.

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
