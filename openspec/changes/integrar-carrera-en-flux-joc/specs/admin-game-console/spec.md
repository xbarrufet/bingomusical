# Spec Delta

## ADDED Requirements

### Requirement: Consola Carrera combina la zona comuna i la zona pròpia
La consola d’administració de Carrera SHALL reutilitzar la capçalera i la fitxa comuna de cançó, i SHALL mostrar els controls d’adjudicació i la cua a la seva zona específica.

#### Scenario: Partida Carrera en marxa
- **WHEN** l’administrador obre una partida Carrera amb una cançó activa
- **THEN** veu la fitxa comuna de cançó i els controls propis per consultar el jugador amb torn, validar la resposta i iniciar una cançó nova

#### Scenario: Resposta pendent
- **WHEN** un o més jugadors han premut el polsador
- **THEN** la zona específica mostra el jugador amb torn i les respostes pendents en ordre d’arribada

#### Scenario: Partida Carrera al lobby
- **WHEN** l’administrador obre una sala Carrera encara no iniciada
- **THEN** veu la capçalera comuna i els controls d’espera i inici propis de Carrera
