# Design

## Context

Veure proposal.md (Why). Estat actual:

- `game.rounds[]` és el model únic al servidor ([server/rounds.js](server/rounds.js)); la ronda actual és `rounds.at(-1)` i `round.status` és l'única font de veritat del revelat.
- `publicGame` ([server/game.js](server/game.js)) el tradueix a `drawn[]`, `timer` i `revealed` (Bingo/Descobriment) i a `hitster.round` (Hitster, amb `drawn` buit). L'emmascarat per audiència es fa per separat a cada forma.
- El frontend llegeix aquests camps a una quinzena de fitxers (admin, jugador, TV).
- L'aplicació no és en producció: no cal compatibilitat cap enrere.

## Goals / Non-Goals

**Goals:**
- Una sola forma pública de ronda i una sola regla d'emmascarat.
- Eliminar les bifurcacions per joc al frontend per a ronda actual, revelat, temps i cançó.
- Substituir directament, en un sol change, sense camps duplicats.

**Non-Goals:**
- Canviar l'API d'accions (`draw`, `reveal`, `pause`...), el model desat o la base de dades.
- Canviar el comportament visible de cap pantalla.
- Mostrar la lletra a Hitster (és el change `lletra-hitster`, que en depèn).

## Decisions

**1. Un serialitzador de ronda únic al servidor.**
Una funció `publicRound(round, audience, ctx)` construeix la forma comuna; `hitsterPart` afegeix `round.hitster` només per a Hitster. `publicGame` emet `rounds = game.rounds.map(publicRound)` i `round = rounds.at(-1) || null`. S'eliminen `drawnItem`, `drawnItems` i `roundTimer`. Alternativa: mantenir `drawn` com a àlies, descartada perquè va contra «camins directes» i deixa dues fonts per a la mateixa dada.

**2. `song` és la pista de Spotify; la pel·lícula viu a `round.hitster.solution`.**
És el que el servidor ja guarda a `round.song`. Evita el doble significat de `title` a BSO.

**3. Una regla d'emmascarat.**
- Admin: totes les rondes completes.
- TV i pantalla pública: `song` és `null` mentre `status === 'answering'`.
- Jugador: només `number`, `playlistNumber` i `status`; a Hitster, a més, `round.hitster` amb la seva pròpia resposta i sense solució fins a revelar.
Centralitzar-ho en una funció evita les divergències que hi havia entre `drawn` i `hitster.round`.

**4. `hitster` a nivell de partida queda només amb estat global.**
`{ colors, correctColors, prepare }`. La preparació (`prepare`) no té ronda encara, així que no pot viure a `round`.

**5. El frontend llegeix `round` directament.**
Els adaptadors de la TV conserven el contracte (`hasSong`, `solution`, `prompt`) però deixen de traduir: `hasSong = Boolean(data.round)`, `solution` llegeix `round.song`. Els comptadors i l'historial llegeixen `rounds`. `lyrics-zone` passa a dependre de `round.number` i `round.status`.

**6. Revelat derivat, mai emmagatzemat.**
`revealed` desapareix de la vista; el frontend fa servir `round.status !== 'answering'` amb un ajudant compartit.

## Risks / Trade-offs

- [Un error d'emmascarat filtra la cançó als jugadors] → Tests per audiència (admin, TV, jugador) per a Bingo i Hitster, abans de migrar el frontend.
- [Canvi gran que toca moltes pantalles alhora] → Ordre per capes (servidor i tests, després admin, TV i jugador) amb `npm test` entre grups i prova manual final.
- [Tests antics fixats a `drawn`/`timer`/`hitster.round`] → Es reescriuen al mateix grup que el canvi que els afecta.
- [Camps que algun consumidor llegeix i no he trobat] → Cerca per `drawn|timer|revealed|hitster.round` a `public/` i `server/` com a comprovació de tancament.

## Migration Plan

Sense migració de dades: la forma pública es deriva de `game.rounds`. Desplegament d'una sola vegada (servidor i frontend junts). Tornar enrere és revertir el commit.
