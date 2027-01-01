# Design

## Context

Vegeu `proposal.md` (Why). Estat actual rellevant:

- Bingo, Discovery i Karaoke empenyen a `game.drawn[]` (`drawSong`, `karaoke-service`). Es persisteix a la taula `draws`, amb clau única `(game_id, playlist_number)`.
- Hitster escriu `game.hitster.currentRound` a `prepareHitsterRound`. Es persisteix dins `games.game_config.hitster`. No omple `drawn`.
- `game.playback` (rellotge de la cançó actual) es persisteix a `games.playback`.
- `publicPlayback` retorna `null` si `!game.drawn.length`. `lyricsPayload` i `karaokeView` llegeixen `drawn.at(-1)`.
- `number` és l'ordre d'extracció. `playlistNumber` és el número de la cançó al cartró i només té sentit a Bingo i Discovery. Els clients amaguen la diferència amb `playlistNumber || number`.
- La DB només serveix per recuperar partides obertes. No es volen resultats de partides tancades.

## Goals / Non-Goals

**Goals:**
- Un sol model de ronda al servidor per a tots els jocs.
- Contracte públic idèntic (`drawn`, `hitster.round`), per no tornar a tocar la TV recentment unificada.
- Persistència simple, per recuperar partides obertes.

**Non-Goals:**
- Canviar el que veuen TV, jugador o admin.
- Activar la lletra a Hitster.
- Moure el rellotge `playback` a la ronda.
- Compatibilitat amb partides obertes del format antic.

## Decisions

**1. `rounds[]` com a historial, ronda actual = `at(-1)`.**
Un helper `currentRound(game)` substitueix `drawn.at(-1)` i `hitster.currentRound`. Alternativa descartada: mantenir `currentRound` separat de l'historial, perquè duplica la font de veritat i és el que ara fa Hitster.

**2. Forma de la ronda.**
```
{ id, number, playlistNumber|null,
  song: { spotifyId, uri, title, artist, year, cover, durationMs },
  startedAt, revealed, deadlineAt?,
  extra?: { hitster: {...} } | { karaoke: {...} } }
```
Els camps de cançó s'unifiquen a `title/artist/year/cover`. Els camps propis de Hitster (`trackTitle`, `artistName`, `artistType`, `releaseYear`) viuen a `extra.hitster.soundtrack`, perquè són dades de catàleg i revisió, no de la ronda. `playlistNumber` és a l'arrel i no dins de `song`: identifica la posició al cartró, no la cançó.

**3. Respostes de Hitster dins la ronda** (`extra.hitster.answers`), no en taula ni estructura a part. Les respostes només importen mentre la partida és oberta.

**4. Persistència com a una sola columna `games.rounds jsonb`.**
Raons: Hitster no té `playlist_number`, i `saveGame` ja reescriu tot l'historial a cada crida. Això elimina la taula `draws`. Alternativa descartada: taula `rounds` amb una fila per ronda, perquè afegeix consultes i esquema per a una dada que només es llegeix sencera en recuperar. `games.playback` es queda com està.

L'estat Hitster actual (`game.hitster`) es reparteix així:

| Camp | Destí |
|---|---|
| `currentRound`, `review` | dins la ronda (`round.extra.hitster`) |
| `usedSoundtrackIds` | derivat de `rounds` (desapareix) |
| `skippedTrackIds`, `correctColors` | es queden a `game.hitster`, persistits a `game_config.hitster` |
| `prepare` | es queda a `game.hitster`, però deixa de persistir-se |

`skippedTrackIds` són candidats descartats abans de crear ronda, així que no es poden derivar de `rounds`. `correctColors` s'acumula per jugador durant tota la partida. `game.hitster` (partida) i `round.extra.hitster` (ronda) són llocs diferents, i el nom es manté.

**5. Les partides obertes es perden.**
Cap lector dual. `hydrateGame` només llegeix `rounds`. Es tria perquè evita codi temporal que algú hauria d'acordar-se d'esborrar.

**6. Vista pública derivada.**
`publicGame` construeix `drawn` (amb les variants admin/screen/player actuals) i `hitster.round` des de `rounds`. Sempre emet `playlistNumber`. Només després d'això s'esborren els fallbacks `|| number` dels clients, com a pas final i aïllat.

**7. Temps del Bingo informatiu, opcional, amb compte enrere a la TV.**
Avui `songSeconds` només existeix per a Hitster (`games-catalog.js`). Passa a ser un camp opcional de la configuració de Bingo i Discovery, amb la mateixa validació (enter 1–600). Si hi és, la ronda té `deadlineAt = startedAt + songSeconds * 1000`; si no, no hi ha `deadlineAt` ni compte enrere. El servidor no fa res en vèncer. La TV mostra el compte enrere a la casella de la cançó. Alternatives descartades: valor fix per a tots (no es pot apagar) i configuració durant la partida (afegeix UI a la consola).

**9. `rounds` s'esborra en tancar la partida.**
`closeGame` buida `rounds` (i les respostes que contenen), ja que els resultats de partides tancades no es volen. Només es conserva el necessari per a l'estat tancat.

**8. `playback` es manté a `game`.**
És el rellotge de la cançó actual i ja és al seu lloc. Només canvia la condició de `publicPlayback`: hi ha ronda actual en comptes de `drawn.length`.

## Migration Plan

La migració es divideix en dues perquè les partides que es juguen durant el canvi no es trenquin (el codi anterior depèn de `draws`; el nou, de `games.rounds`):

1. **Aplicar `202612310002_games_rounds.sql`** (només afegeix la columna). És compatible amb el codi anterior i es pot fer en qualsevol moment.
2. **Desplegar el codi nou**, fora d'una sessió en curs: les partides obertes en aquell moment es perden (decidit).
3. **Aplicar `202612310003_drop_draws.sql`** quan no quedi cap instància anterior. És l'únic pas que no es pot desfer.

Rollback: abans del pas 3 es pot tornar al codi anterior, perquè `draws` encara existeix. Després, no.

## Risks / Trade-offs

- [Superfície gran: ~104 referències a `drawn` i `hitster`] → Fer el canvi per capes, amb la vista derivada en primer lloc, i executar els tests existents a cada capa.
- [Regressió a Hitster, on `rounds.js` és la peça més densa] → Mantenir la lògica tal com està i canviar només on es llegeix i s'escriu l'estat.
- [Partides obertes perdudes al desplegar] → Acceptat; desplegar fora d'una sessió en curs.
- [Una columna JSON gran reescrita a cada `saveGame`] → Ja passa avui amb `draws`; el volum (≤ unes desenes de rondes) és petit.
- [Karaoke empeny a `drawn` amb `playlistNumber = number`] → Passa a `playlistNumber: null` i la vista derivada el normalitza.

## Open Questions

- `skippedTrackIds` es manté a `game.hitster` de moment; es podria revisar més endavant.
