# Design

## Context

Descobriment ja crea partides sense jugadors ni cartrons i reutilitza el control d’extracció aleatòria del Bingo. La configuració de la partida és el punt compartit entre el wizard i el servidor; el màxim de boles del Bingo ja és un valor configurable al servidor.

## Goals / Non-Goals

**Goals:**

- Desar a `config` si el límit de Descobriment és actiu i el seu valor.
- Aplicar el límit al conjunt de cançons disponible per a l’extracció i impedir extraccions un cop exhaurit.
- Mantenir les partides existents sense límit i no afectar altres tipus de joc.

**Non-Goals:**

- Generar cartrons digitals o afegir jugadors a Descobriment.
- Canviar el sorteig de cançons o el límit propi del Bingo.

## Decisions

- El client envia una opció booleana d’activació i un nombre enter de cançons a `config`. Quan l’opció no s’envia en una partida nova, el servidor la normalitza com a activada amb el màxim de boles actual del Bingo. Això manté el valor per defecte coherent amb la configuració del servidor.
- Quan el límit està activat, el servidor prepara una selecció aleatòria de fins a aquest nombre de cançons de la playlist i el control existent les extreu sense repetir-les. Si la playlist és més curta que el límit, s’usen totes les seves cançons. Quan està desactivat, es manté disponible tota la playlist.
- El camp només es valida com a enter positiu quan el límit està activat; el seu valor no restringeix la partida quan la casella està desmarcada.
- Les partides desades anteriorment sense les noves opcions es tracten com a il·limitades per conservar-ne el comportament.
- Alternativa considerada: reaprofitar directament una propietat genèrica `maxSongs`. Es manté una opció pròpia de Descobriment amb activació explícita perquè l’estat «sense límit» quedi representat sense sentinelles numèrics i sense interferir amb el límit del Bingo.

## Risks / Trade-offs

- El màxim de boles pot canviar entre la creació i la càrrega d’una partida. El valor per defecte s’ha de resoldre en crear-la i desar-lo a la configuració perquè la partida no canviï de límit més endavant.
- Una playlist més curta que el límit no pot arribar al nombre sol·licitat. La selecció efectiva es limita a les cançons disponibles i esgota la partida quan no en queden.

## Migration Plan

No cal migració de dades: les partides antigues sense opcions de límit continuen sense límit. El rollback consisteix a retirar la lectura de les noves opcions; les dades addicionals de configuració es poden ignorar.
