## ADDED Requirements

### Requirement: Scroll automàtic de la lletra sense sincronització en Karaoke
En una sessió de Karaoke, la lletra que només té text pla SHALL desplaçar-se automàticament a la TV de manera proporcional al temps de reproducció respecte a la durada de la cançó, i SHALL mostrar un indicador discret que la lletra no està sincronitzada. L'ajust de sincronització SHALL desplaçar el punt del scroll.

#### Scenario: Scroll durant la cançó
- **WHEN** sona una cançó de Karaoke amb lletra sense temps
- **THEN** el text avança de manera contínua i arriba al final aproximadament quan acaba la cançó

#### Scenario: Pausa
- **WHEN** la cançó es pausa
- **THEN** el scroll s'atura i es reprèn en reprendre-la

#### Scenario: Indicador
- **WHEN** la lletra no està sincronitzada
- **THEN** la pantalla mostra l'indicador «lletra sense sincronitzar»

#### Scenario: Ajust de sincronització
- **WHEN** l'organitzador o la TV avança o retarda la sincronització
- **THEN** el punt del scroll es desplaça en el mateix sentit

#### Scenario: Lletra sincronitzada
- **WHEN** la lletra té temps
- **THEN** es manté el resaltat línia a línia, sense scroll proporcional

### Requirement: La lletra de Karaoke es mostra sempre
En una sessió de Karaoke, la lletra de la cançó actual SHALL mostrar-se des que sona, independentment del mode de lletra de les partides.

#### Scenario: Cançó de Karaoke
- **WHEN** comença una cançó de Karaoke
- **THEN** la lletra es mostra sense haver de revelar res
