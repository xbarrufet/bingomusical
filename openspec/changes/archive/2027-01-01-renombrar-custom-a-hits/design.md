# Design

## Context

El joc es diu «Hitster Hits» de cara a l'usuari en alguns llocs i «Custom» en d'altres. Els noms heretats són:

- **Tipus de joc** `hitster-custom`: al catàleg de jocs (`games-catalog.js`), a la creació (`game-service.js`, `hitster/game.js`), a comprovacions (`isHitsterCustom`, `custom-review.js`, `game.js`, `hitster/rounds.js`), a `repositories-common.js` (cartró 5×5), al client (wizard i consola) i desat a `games.game_type` (Supabase) i a `data.gameType` (JSON de SQLite).
- **Catàleg de cançons** sota el nom `hitster-music`: `db/hitster-music.js`, `hitster-music-service.js`, `routes/hitster-music.js` (`/api/hitster/music/*`), `state.hitsterMusicTracks`, la taula `hitster_music_tracks` (Supabase i SQLite), la pantalla `/settings/music` i els tests i scripts `hitster-music-*`.
- **Preguntes** `hitsterMusic*` a `hitster/questions.js`, amb el valor persistit `kind: 'music'` a les rondes desades (`games.rounds`, jsonb).
- El joc «Hitster musical» ja està retirat per spec; només queda la cadena `hitster-music` a `lyricsMode`.

Motivació a `proposal.md`. El comportament observable no canvia, excepte els noms (tipus de joc, rutes, taula).

## Goals / Non-Goals

**Goals:**
- Un sol nom, `hits`, a tipus de joc, mòduls, taula, API, ruta de Settings, textos i tests.
- Que les partides desades i en curs no es trenquin ni durant el desplegament.

**Non-Goals:**
- Canviar el model de rondes, el revelat o la lletra.
- Eliminar les taules `_legacy` ni renombrar-ne índexs.
- Tocar MusicBrainz (font externa): `musicbrainz-service`, `musicbrainz_id` i `tools/catalog-prep/**` es queden.

## Decisions

**1. Alias de lectura `hitster-custom` → `hitster-hits` al carregar, a més de la migració.** Una funció única `canonicalGameType` al catàleg de jocs s'aplica a `hydrateGame` (Supabase) i a la càrrega de partides de SQLite. Així el servidor nou funciona tant si la migració encara no s'ha aplicat com si ja s'ha aplicat; l'únic ordre obligat és codi abans que la migració a Supabase. La creació sí que rebutja `hitster-custom`. *Alternativa descartada:* migrar només la BD, sense alias; obligaria a coordinar migració i desplegament al mateix instant, i el codi antic llegiria `hitster-hits` com un tipus desconegut (cauria a Bingo, vegeu `familyOf`). L'alias es pot treure en un change posterior, quan ja no quedi cap partida antiga.

**2. Migració de dades explícita, idempotent i amb el mateix resultat a les dues bases.**
- Supabase: `202701010003_rename_custom_to_hits.sql` fa `update public.games set game_type = 'hitster-hits' where game_type = 'hitster-custom'` i renombra la taula i els seus elements si existeixen.
- SQLite: nova entrada a `MIGRATIONS` (`PRAGMA user_version`) amb `UPDATE games SET data = json_set(data, '$.gameType', 'hitster-hits') WHERE json_extract(data, '$.gameType') = 'hitster-custom'` i `ALTER TABLE hitster_music_tracks RENAME TO hitster_hits_tracks`. Mai es toca una migració ja publicada.

**3. Renombrat de la taula amb `alter table … rename` i dels seus elements.** A Supabase es renombren la taula `hitster_music_tracks` → `hitster_hits_tracks`, els índexs `hitster_music_tracks_active_idx` i `_year_idx` i el disparador `hitster_music_tracks_set_updated_at`, cada pas protegit per `if exists` (les taules `_legacy` tenen noms diferents i no es toquen). Les polítiques RLS i les restriccions de la taula viatgen amb ella.

**4. Rutes de l'API: renombrat net, sense alias.** `/api/hitster/music/*` → `/api/hitster/hits/*`. Només la consumeix `settings.js`, i mantenir l'alias deixaria dos noms. La pantalla `/settings/music` sí que es manté com a redirecció cap a `/settings/hits` (`history.replaceState`), perquè pot estar en favorits.

**5. `kind: 'music'` de les rondes es queda.** Descriu la forma de la pregunta (cançó, artista, any) davant de `bso`, no el nom del joc, i està persistit a `games.rounds` de partides en curs. Canviar-lo obligaria a reescriure jsonb per un benefici nul. Els noms de funció `hitsterMusic*` sí que passen a `hitsterHits*`, i el valor persistit es documenta amb un comentari.

**6. Noms nous.** `hitster-hits` com a tipus i prefix de fitxers (`db/hitster-hits.js`, `services/hitster-hits-service.js`, `routes/hitster-hits.js`, `hitster/hits-review.js`), `isHitsterHits`, `createHitsterHitsGame`, `editHitsterHitsData`/`confirmHitsterHitsData`, `state.hitsterHitsTracks`, classes i ids `hitster-hits-review*`. Els noms d'endpoint de revisió (`hitster/data/edit` i `hitster/data/confirm`) no canvien: no porten cap nom de joc.

**7. `afegir-hitster-musical` s'arxiva amb `--skip-specs`.** Està complet (17/17) i descriu un joc retirat; sincronitzar els seus deltes crearia specs principals de funcionalitat inexistent. La resta de changes complets sense arxivar que esmenten `hitster-custom` no es toquen.

## Risks / Trade-offs

- **[Finestra entre desplegar el codi i aplicar la migració]** → L'alias cobreix el tipus de joc però no la taula: el catàleg de Hits de Supabase falla fins que s'aplica la migració. Es mitiga fent els dos passos seguits i sense partides de Hits en curs; en mode local no hi ha finestra (SQLite migra sol en arrencar).
- **[Una partida en curs queda desada amb el tipus antic]** → L'alias de la decisió 1 i la migració de la decisió 2 la cobreixen; hi ha un test que carrega una partida `hitster-custom` i comprova que es comporta com a Hits.
- **[La migració de Supabase falla a mitges per un nom d'índex o disparador diferent]** → Cada `rename` és condicional (`if exists`) i tot va dins d'un bloc idempotent; es comprova a la BD abans de desplegar.
- **[Un client antic encara crida `/api/hitster/music/*`]** → Només existeix la pantalla de Settings d'aquest mateix repositori, que es desplega alhora. El service worker puja de versió perquè no serveixi un `settings.js` antic.
- **[Rename massiu amb regressions silencioses]** → El renombrat es fa per fases amb els tests en verd entre cada una, i una cerca final (`git grep`) de `hitster-custom`, `hitster-music` i `hitsterMusic` només pot retornar l'alias, els tests de compatibilitat, `kind: 'music'`, les migracions antigues i els changes arxivats.
- **[Els changes complets sense arxivar conserven «hitster-custom» als seus deltes]** → No afecta la implementació; si s'arxiven més endavant, cal sincronitzar-los amb els noms actuals.

## Migration Plan

1. Desplegar primer el codi. Amb l'alias llegeix bé les partides antigues (`hitster-custom`) i les ja migrades. SQLite local migra sol en arrencar.
2. Aplicar immediatament després `202701010003_rename_custom_to_hits.sql` a Supabase. **No s'ha d'aplicar abans del codi**: el codi antic llegiria `hitster-hits` com un tipus desconegut i la partida es comportaria com un Bingo. Tampoc no requereix còpia de seguretat. Entre el pas 1 i el 2 hi ha una finestra curta en què el catàleg de Hits de Supabase (consulta de cançons i pantalla de Settings) falla, perquè el codi nou consulta la taula `hitster_hits_tracks` i encara no existeix: cal fer els dos passos seguits, sense partides de Hits en curs. L'alias només cobreix el tipus de joc, no la taula.
3. Rollback: el codi torna enrere amb git. La BD també: `alter table … rename` en sentit invers i `update games set game_type = 'hitster-custom' where game_type = 'hitster-hits'`.
