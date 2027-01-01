## MODIFIED Requirements

### Requirement: Mode de lletra per partida
A les partides de Bingo i Descobriment, la configuració SHALL incloure el camp `lyrics` amb valor `off`, `after-reveal` o `always`, amb `after-reveal` per defecte. El wizard SHALL permetre triar-lo, i el servidor SHALL rebutjar qualsevol altre valor. Les partides Hitster no tenen aquest camp (veure «Lletra a Hitster»).

#### Scenario: Valor per defecte
- **WHEN** es crea una partida de Bingo o Descobriment sense indicar `lyrics`
- **THEN** la configuració guarda `lyrics: after-reveal`

#### Scenario: Partida anterior sense el camp
- **WHEN** es carrega una partida de Bingo o Descobriment creada abans d'aquest canvi
- **THEN** es tracta com a `after-reveal`

#### Scenario: Valor no vàlid
- **WHEN** la configuració d'una partida de Bingo o Descobriment envia un valor de `lyrics` diferent dels tres permesos
- **THEN** respon 400 indicant el camp

#### Scenario: Casella "Mostrar lletra" al wizard
- **WHEN** l'organitzador configura una partida de Bingo o Descobriment al wizard
- **THEN** veu la casella "Mostrar lletra", marcada per defecte; si la marca pot triar entre "Després de revelar" i "Sempre", i si la desmarca la partida es crea amb `lyrics: off`

#### Scenario: Lletra desactivada al wizard
- **WHEN** l'organitzador desmarca "Mostrar lletra"
- **THEN** no es descarrega cap lletra, no apareix el comptador al pas 3 i la TV no mostra lletra

## ADDED Requirements

### Requirement: Lletra a Hitster
Les partides Hitster Hits i Hitster BSO SHALL mostrar la lletra de la cançó de la ronda actual amb mode fix `after-reveal`, sense selector al wizard. La decisió SHALL prendre's al servidor i la lletra NO SHALL mostrar-se mentre la ronda no estigui revelada.

#### Scenario: Ronda sense revelar
- **WHEN** la ronda Hitster és `answering`
- **THEN** no es retorna cap lletra i la TV no en mostra

#### Scenario: Ronda revelada amb lletra
- **WHEN** l'organitzador revela la ronda i la cançó té lletra
- **THEN** es retorna la lletra de la cançó de la ronda actual

#### Scenario: Cançó sense lletra
- **WHEN** la ronda es revela i la cançó no té lletra
- **THEN** la TV mostra la vista habitual de la solució, sense errors

#### Scenario: Wizard de Hitster
- **WHEN** l'organitzador configura una partida Hitster al wizard
- **THEN** no veu la casella "Mostrar lletra" i la partida no guarda cap camp `lyrics`

#### Scenario: Nova ronda
- **WHEN** comença una ronda nova
- **THEN** la lletra de la ronda anterior deixa de mostrar-se fins que la nova ronda es revela

### Requirement: Resaltat de la lletra a Hitster
A Hitster, el resaltat del vers actiu i l'ajust de sincronització SHALL funcionar igual que a la resta de jocs, amb el temps de reproducció de la ronda actual.

#### Scenario: Lletra sincronitzada a Hitster
- **WHEN** la ronda és revelada, la cançó sona i la lletra té temps
- **THEN** la TV il·lumina el vers que correspon al temps de reproducció

#### Scenario: Pausa a Hitster
- **WHEN** l'organitzador pausa la música d'una ronda revelada
- **THEN** el resaltat s'atura i continua en reprendre-la
