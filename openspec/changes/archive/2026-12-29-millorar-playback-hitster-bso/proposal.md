# Proposal

## Why

En Hitster BSO la cançó comença sempre des del segon zero i, quan l’inici és una introducció llarga, els 25 segons de resposta poden no contenir prou informació. A més, quan s’acaba el temps la reproducció pot continuar sonant mentre es validen les respostes.

## What Changes

- Pausar automàticament la reproducció de Spotify quan expira el temps de resposta d’una ronda Hitster BSO.
- Iniciar cada cançó des d’un punt aleatori de la pista, prioritzant un fragment que permeti escoltar com a màxim la durada configurada abans del deadline.
- Evitar que el punt aleatori deixi menys temps útil que la durada de la ronda quan la pista és prou llarga.
- Fer que les rondes amb pistes més curtes comencin des del segon zero o des de l’últim punt vàlid.
- Exposar el punt d’inici i l’estat de pausa de la ronda per facilitar la sincronització i el diagnòstic.
- Afegir proves de càlcul de l’offset, pausa al deadline i compatibilitat amb el flux Hitster existent.

## Capabilities

### New Capabilities

- `hitster-bso-playback`: Control del punt d’inici i de la pausa automàtica de la música durant les rondes Hitster BSO.

### Modified Capabilities

- No n’hi ha cap d’arxivada; la capacitat Hitster BSO encara viu com a canvis pendents d’arxiu.

## Impact

- Spotify playback: la reproducció Hitster usarà un `position_ms` aleatori i una pausa autoritativa al final de la ronda.
- Backend: la transició de la ronda al deadline haurà de poder executar una ordre asíncrona de pausa una sola vegada.
- API/vistes: les vistes podran mostrar el punt d’inici i que la música està pausada.
- Compatibilitat: Bingo, Karaoke i Descobriment no canvien el seu playback.
