# Design

## Context

Hitster Custom ja té una playlist snapshot a la partida, resolució runtime de MusicBrainz i repositori de blocs/pistes musicals amb adaptadors Supabase i local. La ronda actual exposa la solució a administració i TV, però no hi ha cap operació per convertir aquesta solució en una dada curada i reutilitzable.

## Goals / Non-Goals

**Goals:**

- Reutilitzar el repositori musical existent amb un bloc reservat `Custom` i operacions idempotents per `spotify_id`.
- Fer que la revisió manual sigui una operació autoritzada tant per l’administrador com per una TV vinculada.
- Separar l’estat d’edició de l’estat confirmat perquè un formulari incomplet no contamini el catàleg.
- Donar prioritat a la dada confirmada durant el prepare de Hitster Custom.

**Non-Goals:**

- No canviar el catàleg BSO, els blocs musicals creats per importació ni Hitster Musical.
- No permetre que una TV pública sense vinculació editi el catàleg.
- No eliminar la resolució automàtica de MusicBrainz per a cançons que encara no estan confirmades.
- No crear un catàleg separat específic per cada partida.

## Decisions

### Reutilitzar `hitster_music_blocks` i `hitster_music_tracks`

La cançó confirmada es desa com una pista normalitzada dins d’un bloc amb nom exacte `Custom`. El repositori afegirà una operació d’upsert per `spotify_id`; en mode local actualitzarà els Maps i en mode Supabase usarà una restricció/consulta d’unicitat existent o una cerca prèvia segura. Això evita duplicats i manté el mateix contracte de lectura per als dos modes.

L’alternativa de guardar-ho dins de cada partida és més simple a curt termini, però no permet reutilitzar la revisió entre partides i duplicaria la lògica de persistència.

### Estat de revisió i normalització dels camps

El formulari mantindrà un valor boolean de UI per «Solista/Grup» i el backend el normalitzarà a l’`artist_type` existent (`artista` o `grupo`). Quan sigui grup, el text introduït al camp `Grup` serà el `artist_name`; quan sigui solista, es conservarà l’artista actual si no se n’introdueix cap canvi. L’any s’enviarà com a text de quatre dígits, es validarà amb `/^[0-9]{4}$/` i es persistirà com a enter.

La confirmació marcarà `manual_review: true` i `source_status: confirmed` (o els equivalents públics), de manera que una pista editada però no confirmada no sigui font autoritativa.

### Endpoints i autorització

S’afegirà una operació de revisió a l’API de partides Hitster, amb identificador de cançó i payload normalitzat. Les peticions de l’administració passaran per l’autenticació d’organitzador; les de la TV reutilitzaran els headers de sessió i secret de TV i validaran que la sessió correspon a la mateixa partida. La resposta retornarà l’estat de partida públic perquè les dues pantalles es puguin repintar sense una segona lectura.

L’alternativa de fer l’escriptura directament contra l’API de catàleg des del navegador es descarta perquè no permetria autoritzar una TV vinculada per partida ni garantir que les dades provenen de la cançó actual.

### Interacció de pantalla

Administració i TV mostraran «Editar dades» quan hi hagi una cançó amb metadades visibles i «Dades OK» quan encara no estigui confirmada. El formulari serà inline o modal lleuger, amb radio/segmented control per Solista/Grup, camp de text per Grup i input numèric amb maxlength 4 per Any. Desar l’edició refrescarà les dades locals; «Dades OK» enviarà la confirmació i quedarà deshabilitat amb indicador d’èxit.

En obrir el formulari, els valors inicials es construiran a partir de la solució resolta actual: primer les dades de l’API de metadades i, com a fallback, els valors disponibles de Spotify. El títol i l’artista de la cançó no es substituiran per camps buits si només existeixen a Spotify; el tipus i l’any quedaran preseleccionats/preomplerts quan la font els hagi resolt. Només els camps sense cap valor disponible començaran buits.

La TV pública sense sessió no mostrarà cap control d’escriptura. La TV vinculada sí que els mostrarà, amb botons grans i focus navegable.

### Prioritat durant el prepare

Quan una candidata de Hitster Custom tingui una pista activa al bloc `Custom` amb `manual_review: true` i camps requerits, `prepareHitsterRound` construirà l’entrada des d’aquesta pista. Si no hi ha cap pista confirmada, es mantindrà el prepare actual amb MusicBrainz. Una entrada confirmada incompleta o inactiva no substituirà l’automatització.

## Risks / Trade-offs

- [Risc] El nom `Custom` podria xocar amb un bloc importat → Mitigació: reservar-lo per aquesta funcionalitat i fer que l’upsert el resolgui per nom exacte.
- [Risc] Dues confirmacions simultànies poden crear duplicats → Mitigació: upsert idempotent i índex/constraint per `spotify_id` dins del bloc.
- [Risc] L’administrador pot editar una cançó quan ja ha canviat la ronda → Mitigació: enviar i validar el `roundId`/`spotifyId` actual; rebutjar la petició si no coincideix.
- [Risc] La TV pot quedar amb una versió antiga de l’estat → Mitigació: resposta amb `publicGame` i polling existent; el servidor torna a validar la cançó actual.
- [Risc] Dades antigues del bloc `Custom` poden quedar inactives o inconsistents → Mitigació: només usar entrades actives, confirmades i amb tots els camps requerits.

## Migration Plan

1. Afegir la normalització i l’upsert del bloc `Custom`, sense migrar dades existents.
2. Afegir les rutes autoritzades i la lectura prioritària al prepare de Hitster Custom.
3. Afegir els controls d’administració/TV i proves de permisos, validació i persistència.
4. Desplegar; les partides existents continuaran usant MusicBrainz fins que una cançó sigui confirmada.

Per revertir-ho, es poden deixar sense ús les entrades `Custom` i retirar els controls/rutes; les dades ja desades no afecten BSO ni Hitster Musical.
