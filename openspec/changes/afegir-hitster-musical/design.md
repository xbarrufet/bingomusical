# Design

## Context

El projecte ja té una implementació de Hitster BSO amb `gameType`, estat de ronda dins la partida, taulell de colors, playback Spotify i persistència comuna. El catàleg BSO usa una taula pròpia amb camps audiovisuals i no és adequat per a les dades musicals. Els JSON musicals actuals són objectes amb `Hitster_bloque` i `canciones`; hi ha dos blocs, 531 cançons úniques i els registres tenen com a mínim Spotify ID, cançó, intèrpret, tipus i any.

## Goals / Non-Goals

**Goals:**

- Afegir un catàleg musical amb blocs seleccionables i importació autenticada.
- Reutilitzar el cicle de vida i les vistes de Hitster BSO sense duplicar la mecànica comuna.
- Mantenir separades les dades musicals de les dades de BSO.
- Fer que la selecció de bloc quedi congelada a cada partida i que les rondes no surtin del bloc.
- Cobrir Basic i Expert amb validació automàtica de respostes numèriques i de text quan el contracte ho permet.

**Non-Goals:**

- No convertir el catàleg musical en una playlist de Spotify.
- No modificar el format dels JSON font existents.
- No barrejar cançons musicals amb entrades BSO en una mateixa partida.
- No afegir edició manual avançada de metadades MusicBrainz més enllà de l’administració bàsica del catàleg.

## Decisions

### Taules separades per al catàleg musical

Es crearan `hitster_music_blocks` i `hitster_music_tracks`.

- El bloc tindrà `id`, `name`, `is_active`, `created_at` i `updated_at`.
- La cançó tindrà `id`, `block_id`, `spotify_id`, `track_title`, `artist_name`, `artist_type`, `release_year`, `musicbrainz_id`, `source_status`, `manual_review`, `confidence`, `source` i estat temporal.
- La unicitat serà `(block_id, spotify_id)`, no `spotify_id` global, perquè el mateix tema pot formar part de blocs diferents.
- S’utilitzarà una clau forana amb comportament restrictiu o equivalent per evitar blocs orfes.

Separar les taules és preferible a afegir `block_name` a `hitster_soundtracks`: evita camps audiovisuals nuls, permet seleccionar blocs de manera explícita i deixa que BSO mantingui el seu contracte actual.

### Normalització i importació

El servei musical acceptarà el format font:

```json
{
  "Hitster_bloque": "Temazos",
  "canciones": [{ "spotify_id": "...", "cancion": "..." }]
}
```

El normalitzador convertirà els camps espanyols a un contracte intern estable. Validarà el nom de bloc, l’array de cançons, Spotify ID, títol, artista, tipus i any abans d’escriure. La ruta d’importació farà una inserció atòmica del bloc i les cançons, amb conflicte identificable si hi ha un duplicat dins del mateix bloc.

No s’importaran automàticament cançons del mateix Spotify ID d’un bloc a un altre durant una única operació; cada fitxer representa una associació de bloc independent.

### API de catàleg

S’afegirà una API autenticada separada de BSO, agrupada sota `/api/hitster/music`:

- `GET /blocks` per llistar blocs i recomptes.
- `GET /tracks` amb filtres per bloc, estat i text.
- `POST /blocks/:blockId/import` o un endpoint equivalent de lot per importar el JSON complet.
- `PATCH` per activar o desactivar blocs i cançons.

El carregador reutilitzarà el patró de `requireOrganizer`, repositori Supabase i fallback en memòria que ja usa el catàleg BSO. La UI d’administració podrà compartir l’àrea de manteniment però mantindrà separades les fonts i els camps.

### Nou tipus de joc i configuració

S’afegirà `hitster-music` al catàleg de jocs amb `blockId` com a dada de creació, `difficulty` en `basic|expert` i `songSeconds` amb el mateix límit que BSO. La partida guardarà una font resumida, per exemple `{ id, name, trackCount }`, i l’estat Hitster musical conservarà els IDs de cançons ja utilitzades.

Es reutilitzaran les funcions comunes de targeta, rondes, deadline, playback, vistes i marcatge. La selecció de cançó i les funcions de pregunta, resposta esperada i solució seran estratègies específiques segons `gameType`, per evitar condicions que interpretin una entrada BSO com a musical.

### Regles de preguntes

La taula de regles musical serà explícita i compartida pel servidor i la UI:

| Dificultat | Verd | Rosa | Groc | Morat | Blau |
|---|---|---|---|---|---|
| Basic | tipus d’intèrpret | abans/després 2000 | any ±4 | dècada | any ±2 |
| Expert | títol | any exacte | intèrpret | dècada | any ±3 |

Les preguntes de text que representen títol o intèrpret es podran validar manualment quan la coincidència exacta no sigui prou tolerant. Les preguntes numèriques i de rang es validaran al servidor amb comparació normalitzada.

### Selecció al wizard

El wizard no reutilitzarà el selector de playlists. Quan el joc sigui `hitster-music`, carregarà els blocs actius i mostrarà el recompte de cançons. La creació enviarà `gameType`, configuració i `blockId`; el servidor tornarà a validar que el bloc tingui cançons actives abans de crear la sala.

### Playback compartit i aïllat

El servei de playback mantindrà l’offset aleatori i la pausa idempotent al deadline per a `hitster-bso` i `hitster-music`. El criteri d’activació serà el tipus de joc Hitster, de manera que Bingo, Karaoke i Descobriment no canviïn.

## Risks / Trade-offs

- [Risc] Un bloc pot quedar amb poques cançons per a una partida llarga → Mitigació: mostrar el recompte al wizard i rebutjar la ronda quan el bloc s’esgoti.
- [Risc] Els JSON poden incorporar un tipus nou diferent d’`artista` o `grupo` → Mitigació: rebutjar valors desconeguts o mapar-los explícitament a `unknown` sense assumir que són un grup.
- [Risc] La mateixa cançó pot tenir camps diferents entre blocs → Mitigació: conservar la fila per bloc i congelar la cançó seleccionada dins la ronda.
- [Risc] El nou joc pot trencar condicions compartides amb BSO → Mitigació: afegir proves de regressió BSO i provar les funcions de pregunta per tipus de joc.
- [Risc] Spotify pot no retornar durada o playback → Mitigació: reutilitzar el fallback actual i permetre que la ronda es reveli encara que la pausa falli.

## Migration Plan

1. Afegir la migració de blocs i cançons, amb índexs, unicitat composta, RLS i timestamps.
2. Afegir normalitzador, repositori, API i proves d’importació per als dos JSON actuals.
3. Afegir `hitster-music` al catàleg, la creació de partida i la selecció de bloc.
4. Reutilitzar i adaptar les pantalles de BSO amb labels i controls de música.
5. Importar els blocs inicials després d’aplicar la migració; l’operació és repetible sempre que no reimporti duplicats.
6. Executar proves específiques i regressió de BSO abans de publicar.
7. Per revertir, desactivar `hitster-music` al catàleg i conservar les taules i dades; no cal tocar partides BSO existents.
