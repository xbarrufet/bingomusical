## MODIFIED Requirements

### Requirement: Estat de revelat únic per ronda
Cada ronda SHALL tenir un únic estat, igual per a tots els jocs, que és l'única font de veritat de si és revelada: una ronda és revelada quan el seu estat no és `answering`. Aquest estat SHALL exposar-se a la vista pública com a `status` de cada ronda, i la vista pública NO SHALL oferir cap altre indicador de revelat.

#### Scenario: Ronda nova sense revelar
- **WHEN** s'inicia una ronda a qualsevol joc (excepte una ronda que el joc crea ja revelada)
- **THEN** la ronda és `answering` a la vista pública

#### Scenario: Confirmar a Hitster
- **WHEN** l'organitzador confirma una ronda revelada de Hitster amb totes les respostes validades
- **THEN** l'estat de la ronda passa a `confirmed` i continua comptant com a revelada

#### Scenario: Revelar a Hitster
- **WHEN** la ronda de Hitster es revela, manualment o en acabar el temps de resposta
- **THEN** la ronda deixa d'estar en `answering` i el seu `status` a la vista pública és `revealed` (o `confirmed` un cop confirmada)

#### Scenario: Partida desada amb el format antic
- **WHEN** es carrega una partida desada abans d'aquest canvi, amb rondes sense estat de revelat
- **THEN** cada ronda es carrega com a `revealed` si ho estava (pel camp `revealed` de la ronda, per l'estat de la ronda de Hitster o, a l'última ronda, pel `revealed` de la partida) i com a `answering` si no, i la partida continua funcionant

## ADDED Requirements

### Requirement: Vista pública uniforme de rondes
La vista pública de la partida SHALL exposar `rounds` (historial) i `round` (la ronda actual, o `null` si no n'hi ha), amb la mateixa forma per a tots els jocs: `id`, `number`, `playlistNumber`, `status`, `startedAt`, `deadlineAt`, `timerPausedAt` i `song`. Les dades pròpies de Hitster SHALL anar a `round.hitster`. La vista NO SHALL emetre `drawn`, `timer`, `revealed` ni `hitster.round`.

#### Scenario: Bingo i Hitster amb la mateixa forma
- **WHEN** un client consulta la vista pública d'una partida de Bingo, Descobriment o Hitster amb una ronda en joc
- **THEN** `round` té els mateixos camps comuns en tots els jocs, i només Hitster afegeix `round.hitster`

#### Scenario: Sense ronda
- **WHEN** la partida encara no ha iniciat cap ronda
- **THEN** `round` és `null` i `rounds` és buit

#### Scenario: Temps de la ronda
- **WHEN** la partida té temps per cançó
- **THEN** `round.deadlineAt` i `round.timerPausedAt` indiquen el límit i la pausa, per a tots els jocs

#### Scenario: Camps antics eliminats
- **WHEN** un client consulta la vista pública de qualsevol partida
- **THEN** la resposta no conté `drawn`, `timer`, `revealed` ni `hitster.round`

### Requirement: Cançó de la ronda a la vista pública
Cada ronda pública SHALL portar `song` amb la pista de Spotify (títol, artista, any, portada, URI i durada), també a Hitster BSO. La informació de la pel·lícula o sèrie SHALL anar a `round.hitster.solution`. `song` SHALL ser `null` mentre la ronda és `answering`, excepte per a l'administrador.

#### Scenario: Ronda sense revelar vista per la TV
- **WHEN** la TV consulta una ronda `answering`
- **THEN** `song` és `null`

#### Scenario: Ronda revelada
- **WHEN** la ronda és `revealed` o `confirmed`
- **THEN** `song` porta títol, artista, any i portada de la pista

#### Scenario: Administrador
- **WHEN** l'administrador consulta una ronda `answering`
- **THEN** `song` porta les dades de la pista

#### Scenario: Hitster BSO
- **WHEN** una ronda de Hitster BSO és revelada
- **THEN** `song` és la pista de Spotify i la pel·lícula o sèrie es llegeix a `round.hitster.solution`

### Requirement: Emmascarat de rondes per audiència
La vista pública SHALL aplicar una sola regla d'emmascarat a totes les rondes. El jugador SHALL rebre de cada ronda només `number`, `playlistNumber` i `status`, i NO SHALL rebre `song`. A Hitster, la ronda actual SHALL portar a més el seu temps (`startedAt`, `deadlineAt`, `timerPausedAt`) i `round.hitster` amb les dades que ja tenia permeses, entre elles la seva pròpia resposta.

#### Scenario: Jugador de Bingo
- **WHEN** un jugador consulta la partida amb rondes en joc
- **THEN** cada ronda porta només `number`, `playlistNumber` i `status`

#### Scenario: Jugador de Hitster
- **WHEN** un jugador de Hitster consulta la ronda en joc
- **THEN** no rep `song` ni la solució abans de revelar-la, i sí el temps de la ronda i la seva pròpia resposta

#### Scenario: Historial a la TV
- **WHEN** la TV consulta `rounds` amb rondes anteriors revelades i una en joc
- **THEN** les revelades porten `song` i la que és en joc, `null`
