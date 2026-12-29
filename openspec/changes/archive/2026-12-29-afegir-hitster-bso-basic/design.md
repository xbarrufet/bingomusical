# Design

## Context

El projecte ja té un catàleg persistent de BSO Hitster amb `spotify_id`, tipus audiovisual, títol i any, i el servei de partides ja gestiona sales, jugadors, vistes per audiència i reproducció Spotify. El Bingo actual genera cartrons a partir de playlists i permet marcar cançons; Hitster BSO necessita un estat de ronda diferent i un taulell que no contingui cançons sinó colors.

## Goals / Non-Goals

**Goals:**

- Afegir Hitster BSO com a joc de sala reutilitzant l’autenticació, el polling i el cicle de lobby existent.
- Fer que el servidor sigui l’autoritat del temps, de les respostes i de la victòria.
- Utilitzar les entrades actives del catàleg directament i reproduir la cançó pel seu `spotify_id`.
- Mantenir separades les dades privades de la solució de les dades visibles a jugador i TV.
- Deixar el model preparat per a una futura dificultat Expert sense implementar-la ara.

**Non-Goals:**

- No seleccionar ni filtrar playlists de Spotify per a Hitster BSO.
- No implementar Expert.
- No afegir preguntes sobre directors, repartiment o altres metadades.
- No canviar les regles ni la presentació dels jocs existents.

## Decisions

### Estat específic de Hitster dins la partida

La partida conservarà el `gameType` i la configuració comuna actuals, i afegirà un bloc específic Hitster amb el taulell de cada jugador, l’entrada jugada i la ronda activa. La ronda serà un objecte persistent amb `id`, `soundtrackId`, `color`, `startedAt`, `deadlineAt`, estat, respostes i resultat de validació.

Això es prefereix a reutilitzar `drawn` i `revealed` del Bingo perquè Hitster té una fase de resposta, una resposta per jugador i una validació manual de títols que no encaixen en el model de cançó descoberta.

### Catàleg com a font de cançons

En crear una partida es consultarà el catàleg actiu i les rondes seleccionaran entrades no utilitzades. La cançó es reproduirà amb la informació de Spotify de l’entrada; no es copiarà el catàleg a una playlist ni es requerirà `playlistId`.

El conjunt d’IDs jugats es conservarà a la partida per evitar repeticions. Si el catàleg s’esgota, no es crearà cap ronda nova i es mostrarà un error accionable.

### Temps autoritatiu del servidor

En iniciar una ronda, el servidor desarà `deadlineAt = startedAt + songSeconds * 1000`. Els endpoints de resposta i marcatge comprovaran aquest límit, de manera que una petició tardana no pugui alterar la ronda encara que un client tingui un rellotge incorrecte. Les pantalles calcularan el compte enrere a partir de `deadlineAt`, però el tancament serà idempotent al servidor.

Es prefereix aquest model a un temporitzador només al navegador perquè administració, TV i jugadors poden perdre polling o reconnectar-se sense desincronitzar la ronda.

### Preguntes i validació

La pregunta es derivarà del color:

- verd: `movie` o `series`;
- rosa: abans o després de 2000;
- morat: any inicial de la dècada, seleccionable entre 1930 i 2030;
- groc: títol lliure, pendent d’administració;
- blau: any de quatre dígits amb marge absolut màxim de 4.

Les respostes automàtiques rebran un resultat calculat pel servidor. Les de títol quedaran en estat `pending` fins que l’administrador les accepti o rebutgi individualment. La solució no formarà part de la vista de jugador mentre la ronda estigui activa.

### Taulell i marcatge

El taulell es generarà com una permutació aleatòria de cinc còpies de cada color i es desarà al jugador. El jugador escollirà explícitament una casella no marcada del color de la ronda després d’una resposta correcta. El servidor verificarà color, propietat, resposta correcta, estat de ronda i que la casella no estigui marcada.

Després de cada marcatge es comprovaran les deu línies possibles del 5×5: cinc files, cinc columnes i dues diagonals. La partida conservarà la llista de guanyadors i permetrà múltiples guanyadors en la mateixa ronda.

### Vistes per audiència

Les vistes existents `admin`, `player` i `screen` es mantindran, però `publicGame` afegirà una projecció Hitster específica. La vista de jugador no rebrà la solució, l’entrada completa ni les respostes d’altres jugadors. Administració rebrà la informació necessària per validar títols i TV rebrà l’estat agregat de respostes i la revelació pública.

### Accions HTTP

Es mantindrà el patró actual d’accions `POST /api/games/:id/...`, afegint accions de domini per iniciar ronda, enviar resposta, resoldre o validar resposta i marcar color. Les accions de jugador exigiran `playerId` i `joinToken`; les de control i validació exigiran l’organitzador de la sala.

## Risks / Trade-offs

- [Risc] El catàleg pot canviar mentre una partida està activa → Mitigació: la ronda desa la seva entrada i les partides només usen entrades actives en el moment de seleccionar-les.
- [Risc] El títol lliure pot requerir criteri humà i retardar el final de la ronda → Mitigació: separar el tancament del temporitzador de la validació i permetre validar cada resposta des de l’administració.
- [Risc] La reproducció per `spotify_id` pot fallar o no estar disponible → Mitigació: reutilitzar el mecanisme d’avisos/fallback de Spotify i conservar la ronda encara que la reproducció falli.
- [Risc] El polling pot repetir accions després d’una reconnexió → Mitigació: IDs de ronda, una resposta per jugador i operacions de tancament/marcatge idempotents.
- [Risc] Les partides antigues no tenen estat Hitster → Mitigació: el comportament existent per Bingo continua sent el valor per defecte i Hitster només s’activa amb el nou `gameType`.

## Migration Plan

1. Afegir el joc i la configuració al catàleg de jocs.
2. Afegir el model d’estat Hitster i la selecció d’entrades actives.
3. Afegir les accions de ronda, resposta, validació, marcatge i finalització.
4. Afegir les vistes del wizard, administració, jugador i TV.
5. Afegir proves de domini i d’API per temporització, validació, línies i guanyadors múltiples.
6. Desplegar; no cal migrar partides existents. Per revertir, es desactiva l’opció del catàleg de jocs i les dades Hitster noves queden sense afectar les partides Bingo antigues.
