# Design

## Context

El backend actual de Hitster exigeix que la ronda estigui confirmada i que la resposta sigui correcta abans d’acceptar `mark`; Admin i TV tenen controls de validació i `startHitsterRound` bloqueja una nova pregunta fins a la confirmació anterior.

## Goals / Non-Goals

**Goals:**

- Fer que el marcatge sigui una operació simple de persistència de casella.
- Eliminar la confirmació global com a estat necessari de la ronda.
- Conservar respostes i un registre administratiu de colors encertats per revisar línies.
- Fer que Admin/TV siguin pantalles de consulta i seguiment, no de control del progrés dels jugadors.

**Non-Goals:**

- No eliminar les respostes ni el resultat automàtic informatiu.
- No validar automàticament una línia com a guanyadora només perquè el resum tingui colors.
- No modificar les regles ni les pantalles dels altres jocs.

## Decisions

- `markHitsterCell` deixarà de comprovar `validationConfirmedAt`, `validatedCorrect` i coincidència amb el color de la ronda. Acceptarà `marked: true/false` per qualsevol casella no buida mentre la partida estigui activa.
- El guanyador es continuarà detectant per línia física del taulell, però la pantalla Admin mostrarà també el resum de colors encertats i les respostes per fer la comprovació humana.
- El model de ronda conservarà camps antics de validació per compatibilitat de dades, però les noves rondes no els usaran com a gate. El botó global de confirmació i les seves rutes/UI es retiraran del flux.
- El resum administratiu es desarà per jugador com una col·lecció de colors. Es podrà editar amb una acció específica de registre, diferenciada de `hitster/validate`, perquè no sembli una barrera de validació.
- `startHitsterRound` permetrà començar una nova pregunta quan no hi hagi una ronda activa, sense exigir `validationConfirmedAt` de l’anterior.

## Risks / Trade-offs

- [Risc] Un jugador pot marcar caselles incorrectes → Mitigació: és el comportament intencionat; la comprovació de línia es fa en grup.
- [Risc] El resum administratiu pot no coincidir amb el taulell → Mitigació: es presenta com a suport i es revisen respostes i caselles abans d’acceptar una reclamació.
- [Risc] Clients antics intenten confirmar validacions → Mitigació: les rutes poden respondre idempotentment o quedar com a compatibilitat sense bloquejar el nou flux.
- [Risc] Les dades antigues tenen estats `confirmed` → Mitigació: es mantenen llegibles i el nou marcatge no depèn d’aquests camps.

## Migration Plan

1. Relaxar el servei de marcatge i permetre `marked: false` per Hitster.
2. Separar i persistir el resum de colors encertats per jugador.
3. Retirar controls de confirmació d’Admin/TV i desbloquejar la nova pregunta.
4. Afegir proves de marcatge lliure, persistència i aïllament.
