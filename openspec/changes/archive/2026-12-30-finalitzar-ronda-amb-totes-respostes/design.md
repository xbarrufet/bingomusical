# Design

## Context

Actualment `hitsterTick` només tanca una ronda quan arriba el `deadline`; aquest camí ja calcula la solució, transforma els estats de les respostes i pausa Spotify de manera idempotent. `answerHitster` desa cada resposta però no comprova si ja han contestat tots els jugadors.

## Goals / Non-Goals

**Goals:**

- Tancar la ronda després de l’última resposta requerida i reutilitzar el camí de finalització existent.
- Fixar els jugadors requerits quan es crea la ronda per no fer dependre el resultat de les entrades tardanes.
- Conservar les respostes de text com a `pending` després del tancament.
- Fer que la resposta de l’últim jugador ja retorni la ronda finalitzada.

**Non-Goals:**

- No canviar els marges ni la lògica de correcció automàtica de les respostes.
- No finalitzar una partida ni declarar guanyadors només perquè una ronda s’hagi tancat.
- No comptar jugadors que s’incorporin després de començar la ronda com a requisit d’aquesta ronda.

## Decisions

### Snapshot de jugadors requerits

La ronda conservarà els identificadors dels jugadors presents quan es crea (`requiredPlayerIds`). La regla s’aplica només si el snapshot té almenys un jugador i si cada identificador té una resposta a la ronda. Això evita que un late join bloquegi una ronda ja en curs i fa que «tots» sigui determinista.

Alternativa descartada: comparar sempre amb `game.players` actual. Un jugador nou podria fer impossible el tancament automàtic o canviar la regla a mig compte enrere.

### Reutilització del tancament temporal

Es separarà la part que marca la ronda com a revelada, calcula la solució i pausa Spotify de la comprovació del temps. `hitsterTick` la cridarà pel `deadline`, i `answerHitster` la cridarà després d’afegir la darrera resposta. El guard `round.status === 'answering'` i `pauseRequestedAt` mantindrà el tancament idempotent.

Alternativa descartada: simular un `deadline` modificant l’hora. És més fràgil i pot alterar el compte enrere o els logs de playback.

### Resposta de l’últim jugador

Després d’afegir i desar la resposta, el servidor comprovarà si la ronda s’ha tancat i retornarà la vista del jugador amb l’estat final. Les respostes pendents de text no es convertiran automàticament en correctes o incorrectes.

## Risks / Trade-offs

- [Un jugador registrat pot estar desconnectat i impedir el tancament] → Es manté el criteri explícit de jugadors requerits; el `deadline` continua sent el límit de seguretat.
- [La pausa pot fallar a Spotify] → Es conserva el comportament actual: la ronda es revela igualment i es desa l’error de playback.
- [Dues respostes arriben gairebé alhora] → El guard d’estat i el desat existent fan que només el primer tancament efectiu executi la pausa i la revelació.
