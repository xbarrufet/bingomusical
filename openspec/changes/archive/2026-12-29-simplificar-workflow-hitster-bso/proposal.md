# Proposal

## Why

El flux actual de Hitster BSO ha acumulat bloquejos de validació, confirmació i permisos de marcatge que fan que una partida informal sigui massa lenta. Volem que el joc confiï en els jugadors i que l’administració serveixi només per consultar respostes i comprovar una línia quan algú la canta.

## What Changes

- Permetre que els jugadors marquin i desmarquin qualsevol casella del seu taulell en qualsevol moment mentre la partida estigui activa.
- Eliminar els bloquejos de servidor basats en resposta correcta, color de ronda, deadline o confirmació administrativa.
- Continuar desant totes les respostes enviades amb el seu color, valor i resultat automàtic quan sigui calculable.
- Eliminar el botó i el flux explícit de “Validar respostes” i “Confirmar validació” d’Admin i TV.
- Mostrar a Admin i TV les respostes com a informació per a la revisió conjunta, sense convertir-les en una barrera del joc.
- Mantenir un resum administratiu dels colors que cada jugador porta considerats encertats, editable com a registre de comprovació i sense efecte sobre el marcatge.
- Comprovar la línia a partir del taulell que el jugador presenta i del resum de colors/respostes disponible a Admin.

Assumpció de la proposta: l’Admin pot ajustar el registre de colors encertats després de la conversa del grup, però aquest registre mai bloqueja ni habilita caselles.

## Capabilities

### New Capabilities

- `hitster-bso-trusted-workflow`: Flux Hitster BSO basat en confiança, marcatge lliure i comprovació administrativa no bloquejant.

### Modified Capabilities

- No n’hi ha cap d’arxivada; la capacitat Hitster BSO encara viu com a canvis pendents d’arxiu.

## Impact

- Backend: simplificació de les regles de `mark` i eliminació de la confirmació obligatòria.
- Frontend: player amb marcatge/desmarcatge sempre disponible i Admin/TV sense botó de validació.
- Persistència: registre de colors encertats per jugador i respostes conservades per consulta.
- Compatibilitat: Bingo, Karaoke i Descobriment no canvien.
