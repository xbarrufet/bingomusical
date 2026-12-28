## ADDED Requirements

### Requirement: Control de Karaoke des de la TV
En una sala de Karaoke, el token de la TV vinculada SHALL permetre, a més de les accions existents, l'acció «Reprodueix» de la cua, i la barra de controls SHALL mostrar-la. El token NO SHALL permetre afegir ni cancel·lar peticions, ni cercar cançons, ni finalitzar la sessió.

#### Scenario: Reprodueix amb el comandament
- **WHEN** la TV vinculada a una sessió de Karaoke executa «Reprodueix» amb el comandament
- **THEN** sona la primera petició de la cua i la vista es refresca

#### Scenario: Barra de Karaoke
- **WHEN** la TV mostra una sessió de Karaoke
- **THEN** la barra ofereix Reprodueix, Pausa o Reprèn, i l'ajust de la sincronització; no ofereix Revela ni Nova cançó

#### Scenario: Acció no permesa
- **WHEN** la TV intenta cancel·lar una petició, afegir-ne una, cercar o finalitzar la sessió
- **THEN** la petició es rebutja amb 403

#### Scenario: Reprodueix en una partida de joc
- **WHEN** una TV vinculada a una partida de Bingo o Descobriment intenta «Reprodueix» de la cua
- **THEN** la petició es rebutja
