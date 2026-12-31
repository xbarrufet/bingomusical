# Design

## Context

`PATCH /api/hitster/music/tracks/:id` només accepta `isActive` (`toggleTrack`). El catàleg BSO ja resol l'edició amb un editor JSON a la fila; per a Hits el JSON d'importació és un array i rebutja duplicats, així que no serveix per editar.

El catàleg BSO ja té un `PATCH` parcial, però la UI només l'oferia com a editor JSON per fila.

## Decisions

1. **Estendre el PATCH existent**, no crear un endpoint nou. El cos és un objecte parcial; `isActive` segueix funcionant (compatibilitat amb el botó actual). Substituir `toggleTrack` per `updateTrack(id, patch)` i fer que `toggleTrack` la cridi.
2. **Validació reutilitzada**: extreure de `normalizeTrack` la validació per camp (títol, artista, tipus, any) a `normalizePatch(input)` al servei, que valida només els camps presents i accepta alias camelCase (com `toPublicTrack`). Rebutja `spotify_id`.
3. **Confirmació implícita**: una edició de dades (no un simple toggle d'estat) posa `manual_review=true`, `source_status='confirmed'`, `source='manual-edit'`. Alternativa descartada: conservar l'estat; es perdria la garantia que el que l'organitzador ha corregit guanya sobre dades de referència.
4. **UI**: formulari en línia a la fila (o panell d'edició com el de BSO) amb inputs per títol, artista, `select` de tipus, any i casella d'actiu; Desar/Cancel·lar. Reutilitza `api()` i els estils `settings-*`. Mostra l'error del servidor al formulari.
5. **Persistència**: Supabase `update(...).eq('id', id)`; mode local actualitza el `Map` i `sqlite.saveHitsterMusicTrack`. `updated_at` ja es gestiona amb trigger a Supabase; en memòria s'assigna a mà.
6. **BSO**: sense canvis de backend. La UI reutilitza el PATCH parcial i el mateix patró de fila editable que Hits (títol de cançó, títol, títol localitzat, any, actiu); els valors buits de títol localitzat i any s'envien com a `null`. S'elimina el mode d'edició JSON per fila; el JSON queda només per importar.
7. **CSS**: la taula de Settings tallava les accions dins el panell estret; s'estreny la taula, les accions van en línia sense salt de línia i les files en edició tenen estil propi.

## Risks

- Edició d'una cançó usada en una partida en curs: no afecta, les rondes ja guarden les seves dades.
- Concurrència: l'últim a desar guanya; acceptable (un sol organitzador).
