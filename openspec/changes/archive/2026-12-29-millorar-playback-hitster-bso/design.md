# Design

## Context

La reproducció actual de Spotify envia cada pista amb `position_ms: 0`. El deadline Hitster es processa dins de la sincronització de vistes mitjançant `hitsterTick`, que avui és síncrona i només canvia l’estat de la ronda. La pausa de Spotify és una operació asíncrona i pot fallar si no hi ha dispositiu actiu.

## Goals / Non-Goals

**Goals:**

- Calcular un offset aleatori segur a partir de la durada real de la pista i dels segons configurats.
- Enviar aquest offset en la mateixa ordre que inicia la pista.
- Pausar automàticament al deadline, una sola vegada, sense bloquejar la revelació si Spotify falla.
- Desar a la ronda l’offset i l’estat/avís de pausa perquè Admin, TV i player siguin coherents.

**Non-Goals:**

- No canviar la durada configurada de la ronda ni les regles de resposta.
- No pausar la cançó manualment abans del deadline.
- No modificar el playback de Bingo, Karaoke o Descobriment.

## Decisions

- El punt d’inici es calcularà després d’obtenir la durada de la pista: `maxOffset = max(0, durationMs - songSeconds * 1000)` i `offsetMs` aleatori dins del rang. Si no hi ha durada, l’offset serà zero.
- L’API interna de reproducció acceptarà un `positionMs` opcional i el passarà a Spotify; els callers existents conservaran el valor zero per defecte.
- La transició del deadline separarà la mutació d’estat de la pausa: primer es marca la ronda com a revelada i `pauseRequestedAt`; després s’intenta pausar. Això evita que un error de Spotify deixi la ronda en answering.
- `pauseRequestedAt` funcionarà com a idempotency key. Un error quedarà registrat com `playbackPauseError`, però no es repetirà en cada polling.
- La reproducció Hitster començarà amb una primera ordre per obtenir la durada i, si cal, la implementació haurà d’assegurar que l’offset es decideix abans de la reproducció efectiva; no s’acceptarà reproduir primer a zero i saltar després si això provoca una intro audible.

## Risks / Trade-offs

- [Risc] La durada retornada per Spotify pot ser nul·la → Mitigació: offset zero i registre del comportament.
- [Risc] El punt aleatori pot caure en silenci o en una transició musical → Mitigació: el rang exclou l’últim fragment que no cobriria la ronda, però es manté aleatori per requisit.
- [Risc] Diverses vistes poden detectar el deadline alhora → Mitigació: `pauseRequestedAt` es desa abans de fer la crida i la pausa és idempotent a nivell de ronda.
- [Risc] Spotify pot fallar en pausar → Mitigació: la ronda es revela igualment i les vistes exposen l’avís.

## Migration Plan

1. Afegir el suport opcional d’offset a l’ordre de reproducció.
2. Afegir el càlcul i la persistència de l’offset a les rondes Hitster.
3. Fer asíncrona i idempotent la pausa del deadline Hitster.
4. Afegir proves unitàries/domini i HTTP, i executar la regressió simple.
5. Fer rollback eliminant l’offset i la pausa automàtica; les rondes antigues sense aquests camps continuaran sent consultables.
