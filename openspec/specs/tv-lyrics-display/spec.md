# tv-lyrics-display Specification

## Purpose

Mostrar a la pantalla de TV la lletra de la cançó que sona, il·luminant el vers actiu, segons un mode configurable per partida.

## Requirements

### Requirement: Mode de lletra per partida
La configuració de la partida SHALL incloure el camp `lyrics` amb valor `off`, `after-reveal` o `always`, amb `after-reveal` per defecte. El wizard SHALL permetre triar-lo, i el servidor SHALL rebutjar qualsevol altre valor.

#### Scenario: Valor per defecte
- **WHEN** es crea una partida sense indicar `lyrics`
- **THEN** la configuració guarda `lyrics: after-reveal`

#### Scenario: Partida anterior sense el camp
- **WHEN** es carrega una partida creada abans d'aquest canvi
- **THEN** es tracta com a `after-reveal`

#### Scenario: Valor no vàlid
- **WHEN** la configuració envia un valor de `lyrics` diferent dels tres permesos
- **THEN** respon 400 indicant el camp

#### Scenario: Casella "Mostrar lletra" al wizard
- **WHEN** l'organitzador configura la partida al wizard
- **THEN** veu la casella "Mostrar lletra", marcada per defecte; si la marca pot triar entre "Després de revelar" i "Sempre", i si la desmarca la partida es crea amb `lyrics: off`

#### Scenario: Lletra desactivada al wizard
- **WHEN** l'organitzador desmarca "Mostrar lletra"
- **THEN** no es descarrega cap lletra, no apareix el comptador al pas 3 i la TV no mostra lletra

### Requirement: Visibilitat decidida pel servidor
`GET /api/games/:id/lyrics` SHALL retornar la lletra de la cançó actual només si el mode ho permet, i la decisió SHALL prendre's al servidor.

#### Scenario: Mode after-reveal sense revelar
- **WHEN** el mode és `after-reveal` i la cançó actual no s'ha revelat
- **THEN** no es retorna la lletra

#### Scenario: Mode after-reveal revelada
- **WHEN** el mode és `after-reveal` i la cançó actual s'ha revelat
- **THEN** es retorna la lletra

#### Scenario: Mode always
- **WHEN** el mode és `always`
- **THEN** es retorna la lletra de la cançó actual des que sona

#### Scenario: Mode off o sense lletra
- **WHEN** el mode és `off` o la cançó no té lletra
- **THEN** no es retorna cap lletra

### Requirement: Resaltat del vers actiu
La TV SHALL mostrar la línia actual i les properes, i SHALL il·luminar la línia que correspon al temps de reproducció, calculat amb un rellotge local entre les respostes del servidor.

#### Scenario: Lletra sincronitzada
- **WHEN** la lletra és sincronitzada i la cançó sona
- **THEN** s'il·lumina la línia amb l'últim `timestamp` menor o igual al temps de reproducció

#### Scenario: Lletra sense sincronització
- **WHEN** només hi ha text pla
- **THEN** es mostra el text sense resaltat

#### Scenario: Cançó sense lletra
- **WHEN** la cançó no té lletra
- **THEN** la TV manté la vista habitual sense errors

### Requirement: Temps de reproducció coherent
El servidor SHALL registrar l'instant en què comença cada cançó i el temps acumulat en pausa, de manera que el temps de reproducció no avanci mentre la música és en pausa i es reprengui en reprendre-la.

#### Scenario: Pausa i represa
- **WHEN** l'organitzador pausa i reprèn la música
- **THEN** el resaltat s'atura durant la pausa i continua des del mateix punt

#### Scenario: Nova cançó
- **WHEN** s'extreu una cançó nova
- **THEN** el temps de reproducció torna a començar des de zero

### Requirement: Correcció i ajust de la sincronització
El servidor SHALL corregir periòdicament el temps de reproducció amb la posició real de Spotify, i l'organitzador SHALL poder ajustar un decalatge per partida.

#### Scenario: Deriva detectada
- **WHEN** la posició real de Spotify difereix del rellotge propi
- **THEN** el servidor reajusta el temps de la cançó

#### Scenario: Ajust manual
- **WHEN** l'organitzador avança o retarda el decalatge
- **THEN** la TV aplica el decalatge al resaltat

#### Scenario: Spotify no respon
- **WHEN** la lectura de la posició falla
- **THEN** el resaltat continua amb el rellotge propi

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
