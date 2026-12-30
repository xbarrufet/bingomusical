# Proposal

## Why

Descobriment permet fer sonar una playlist sencera, però quan s’utilitzen cartrons físics el grup necessita poder tancar la partida després d’un nombre concret de cançons. Afegir-hi un límit configurable converteix Descobriment en una partida de bingo sense cartrons digitals, mantenint el sorteig aleatori de cançons.

## What Changes

- Afegir a la configuració de Descobriment una casella per activar un límit de cançons i un camp numèric que només s’habilita quan la casella està marcada.
- Activar el límit per defecte amb el valor del màxim de boles configurat per al Bingo; desmarcar la casella significa que no hi ha límit.
- Fer que la partida triï cançons aleatòriament de la playlist sense repetir-les i s’aturi quan arribi al límit configurat.
- Mantenir l’ús de Descobriment sense cartrons digitals ni jugadors connectats.

## Capabilities

### New Capabilities

### Modified Capabilities

- `discovery-game`: afegir configuració opcional de límit i aplicar-la al sorteig i a la finalització de les extraccions.
- `game-creation-wizard`: permetre configurar el límit de cançons a les opcions de Descobriment.

## Impact

- Wizard de creació de partides, configuració desada de Descobriment, creació i control de partides i lògica d’extracció de cançons.
- Les partides de Descobriment existents sense aquesta opció conservaran el comportament sense límit.
