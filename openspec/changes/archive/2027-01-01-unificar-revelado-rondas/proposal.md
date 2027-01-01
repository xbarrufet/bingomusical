## Why

Avui «ronda revelada» es desa de tres maneres diferents: `game.revealed` (Bingo i Descobriment), `round.revealed` (Bingo i Descobriment) i `extra.hitster.status` (Hitster). Hitster no posa mai `round.revealed` ni `game.revealed`, així que qualsevol codi que comprovi «revelada» sobre la ronda comuna, com la política `after-reveal` de `lyricsPayload`, no funcionaria mai a Hitster. És el prerequisit del change `afegir-lletra-hitster` i, de passada, treu una duplicació que ja ha causat confusió (`game.revealed` i `round.revealed` s'han de mantenir sincronitzats a mà).

## What Changes

- La ronda (`round`) passa a tenir un camp `status` com a única font de veritat del revelat per a tots els jocs: `answering` (sense revelar), `revealed` i, només a Hitster, `confirmed` (revelada i amb les respostes validades). Una ronda és «revelada» quan el seu `status` no és `answering`.
- Bingo i Descobriment: `startRound` crea la ronda amb `status: 'answering'` (o `revealed` si el joc la vol revelada des del principi, com Descobriment) i `revealSong` la posa a `revealed`.
- Hitster: el `status` que vivia a `extra.hitster.status` puja a la ronda; `extra.hitster` deixa de tenir `status`. El `hitster.round.status` que veuen els clients no canvia.
- **BREAKING (intern):** s'eliminen `game.revealed` i `round.revealed` de l'estat desat. La columna `games.revealed` de Supabase es deixa com és (ja no s'escriu ni es llegeix) perquè un rollback del codi no falli; esborrar-la queda per a una migració posterior.
- Els clients continuen rebent `revealed` (booleà) al JSON públic i `drawn[].revealed`, però ara derivats de la ronda actual i de cada ronda. A Hitster, `revealed` passa a ser cert un cop la ronda es revela (abans era sempre fals).
- Compatibilitat: una partida desada sense `status` a les rondes es normalitza en carregar-la a partir de `round.revealed`, `extra.hitster.status` i `game.revealed`, sense perdre l'estat.
- `lyricsPayload` comprova `round.status`.

## Capabilities

### New Capabilities

(cap)

### Modified Capabilities

- `game-lifecycle`: la revelació d'una ronda es registra amb un únic estat de ronda; el camp públic `revealed` es deriva d'aquest estat, també a Hitster; les partides desades amb el format antic continuen funcionant.

## Impact

- Servidor: `server/rounds.js` (`startRound`, `drawnItem`, helper de normalització), `server/game.js` (`publicGame`, `hitsterView`), `server/services/game-service.js` (`revealSong`, `drawSong`), `server/services/bingo-service.js`, `discovery-service.js`, `hitster/game.js`, `hitster/rounds.js`, `game-support.js`, `lyrics/lyrics.js`.
- Persistència: `repositories-common.js` (`hydrateGame`), `repositories-supabase.js`, `repositories-local.js`/`sqlite.js` (normalització en carregar; cap migració SQL, l'estat és JSON). Supabase: cap migració obligatòria.
- Frontend: només es llegeix el que el servidor ja envia; cap canvi esperat (`data.revealed`, `drawn[].revealed`, `hitster.round.status`).
- Tests: `rounds-test`, `discovery-test`, `smarttv-test`, `lyrics-test`, `hitster-round-completion-test` i fixtures que creen rondes amb `revealed`.
- Docs: `docs/tecnic.md` (model de ronda, taula `games`).
- No inclou la lletra a Hitster (`afegir-lletra-hitster`).
