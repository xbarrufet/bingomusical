# Design

## Context

El servidor ja desa `game.hitster.prepare` amb estat `preparing`, `ready` o `failed` durant `startHitsterRound`, però les vistes d’administració i TV no el representen de manera explícita. Les respostes d’any passen per `hitsterMusicAnswerCorrect`; la comparació actual converteix primer el valor amb `Number`, cosa que permet acceptar formats que no són una seqüència estricta de dígits en les preguntes amb marge.

## Goals / Non-Goals

**Goals:**

- Fer visible l’estat de preparació a Admin i TV amb el mateix estat que ja exposa la partida.
- Evitar que una petició repetida o una actualització durant la preparació presenti una ronda com a disponible abans d’hora.
- Validar primer el format textual de les respostes d’any i només després comparar el valor numèric.
- Cobrir el comportament amb tests de preparació i de formats numèrics invàlids.

**Non-Goals:**

- No canviar el procés de consulta de MusicBrainz ni la selecció de candidates.
- No afegir un nou canal de notificacions en temps real; es reutilitzarà el refresc/polling existent.
- No aplicar la restricció numèrica a preguntes de títol, artista, director o personatge.

## Decisions

### Estat de preparació reutilitzat

Es farà servir `hitster.prepare.status` com a font única. Admin i TV interpretaran `preparing` com «Preparant la cançó…» i desactivaran l’acció d’iniciar una altra ronda; `ready` es considerarà només un estat transitori abans que aparegui la ronda, i `failed` mostrarà l’error retornat pel servidor. Això evita afegir un endpoint o un estat duplicat.

Alternativa descartada: mantenir un indicador només al navegador. No seria fiable per a la TV ni després d’una actualització de la pàgina.

### Validació textual abans de convertir a número

Per a `release_year`, el servidor exigirà exactament quatre dígits. Per a `release_year_margin`, exigirà un o més dígits. Només després d’aquesta comprovació es farà la conversió a enter i la comparació amb l’any esperat.

Alternativa descartada: confiar només en `Number.isInteger(Number(value))`. Accepta representacions com la notació científica i no expressa la restricció de format que necessita la interfície.

### Control d’entrada compartit

El jugador rebrà un input de text amb `inputmode="numeric"`, patró de dígits i longitud màxima per a l’any exacte. La validació del servidor continuarà sent l’autoritat, perquè les peticions poden arribar sense passar per aquesta interfície.

## Risks / Trade-offs

- [El polling pot trigar fins al següent refresc a reflectir el canvi] → Reutilitzar l’actualització periòdica existent i actualitzar immediatament el botó després de l’acció de l’organitzador.
- [Alguns teclats mòbils encara permeten caràcters no numèrics] → El patró de l’input és només una ajuda; el servidor rebutja sempre els formats no vàlids.
- [Un error de preparació pot quedar visible fins a la següent acció] → Mostrar el missatge de `failed` i deixar l’acció disponible per tornar-ho a provar.
