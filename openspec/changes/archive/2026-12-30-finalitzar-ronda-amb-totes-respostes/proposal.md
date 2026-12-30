# Proposal

## Why

Quan tots els jugadors ja han respost, mantenir la música fins que s’esgoti el temps allarga innecessàriament la ronda i retarda la revelació. La ronda hauria d’acabar immediatament quan ja no queda cap resposta pendent.

## What Changes

- Finalitzar automàticament una ronda Hitster quan tots els jugadors registrats en el moment d’iniciar-la han enviat una resposta.
- Aplicar la mateixa finalització que quan arriba el `deadline`: aturar la reproducció, revelar la solució i tancar la recepció de respostes.
- Mantenir les respostes de text com a pendents de validació manual, encara que la ronda ja s’hagi tancat.
- Mantenir el comportament actual per a partides sense jugadors o mentre encara quedi algun jugador sense respondre.
- Aplicar-ho a Hitster BSO, Hitster musical i Hitster Custom.

## Capabilities

### New Capabilities

- `hitster-round-completion`: Finalització anticipada i idempotent d’una ronda quan totes les respostes requerides han arribat.

### Modified Capabilities

- Cap.

## Impact

- `server/services/game-service.js` per detectar la darrera resposta i reutilitzar la finalització temporitzada de la ronda.
- API pública de la partida i pantalles existents, que rebran abans l’estat revelat i la solució.
- Tests d’integració de Hitster per cobrir finalització amb totes les respostes, respostes pendents i deadline existent.
- No s’afegeixen dependències ni canvia el flux de validació manual.
