# Tasks

## 1. Catàleg i persistència musical

- [x] 1.1 Crear la migració Supabase de `hitster_music_blocks` i `hitster_music_tracks`, amb unicitat `(block_id, spotify_id)`, índexs, RLS i timestamps; verificar-la amb el check de migracions i una inserció/consulta de prova.
- [x] 1.2 Implementar el normalitzador i validador del JSON `Hitster_bloque`/`canciones`, incloent els camps obligatoris, tipus d’intèrpret, any i metadades opcionals; verificar-lo amb casos vàlids, camps absents i tipus desconeguts.
- [x] 1.3 Implementar el repositori en memòria i Supabase per blocs, cançons, filtres, activació i importació atòmica; verificar duplicats dins del bloc, cançons compartides entre blocs i rollback d’un lot invàlid.
- [x] 1.4 Afegir la ruta autenticada de catàleg musical i la pantalla o secció d’administració per consultar, importar i activar/desactivar blocs; verificar 401 sense sessió i actualització de la taula després d’importar.
- [x] 1.5 Afegir una prova d’importació dels dos JSON actuals i verificar que crea «Bingo Español» amb 225 cançons i «Temazos» amb 306 cançons sense duplicats.

## 2. Tipus de joc i selecció de bloc

- [x] 2.1 Afegir `hitster-music` al catàleg de jocs amb configuració `basic|expert`, `songSeconds` i límits compartits amb Hitster BSO; verificar defaults, validació i rebuig de configuracions invàlides.
- [x] 2.2 Implementar la creació de partida amb `blockId`, validar que el bloc estigui actiu i tingui cançons, i persistir el resum del bloc a la partida; verificar creació correcta, bloc absent i bloc desactivat.
- [x] 2.3 Actualitzar el wizard per mostrar Hitster musical, carregar blocs i recomptes, permetre triar Basic/Expert i enviar `blockId` sense mostrar playlists; verificar selecció, canvi enrere/endavant i reobertura d’una sala lobby.
- [x] 2.4 Actualitzar les vistes de lobby i el resum de partida perquè mostrin el nom del bloc seleccionat sense alterar el flux de Hitster BSO; verificar regressió del wizard BSO existent.

## 3. Mecànica musical de rondes i playback

- [x] 3.1 Reutilitzar el cicle de vida Hitster per generar taulells i estat de ronda musical, seleccionant només cançons del bloc i evitant repeticions; verificar bloc únic, esgotament i primera ronda manual.
- [x] 3.2 Implementar les preguntes Basic i Expert i les respostes esperades dels cinc colors, incloent marges ±4, ±2 i ±3, any exacte, dècada, títol i artista; verificar una prova de domini per color i dificultat.
- [x] 3.3 Integrar la cançó musical amb Spotify, l’offset aleatori i la pausa idempotent al deadline; verificar durada curta, durada llarga, error de pausa i que Bingo/Karaoke/Descobriment no canvien.
- [x] 3.4 Actualitzar les projeccions Admin, TV i player amb labels musicals, solució protegida i controls de resposta; verificar que el jugador no rep la solució durant una ronda activa.
- [x] 3.5 Connectar el marcatge local i l’avís de línia a `hitster-music` sense duplicar la graella ni fer validació de línies al servidor; verificar marcatge local i continuïtat de la partida.

## 4. Integració i regressió

- [x] 4.1 Afegir una prova HTTP completa de Hitster musical: importar bloc, crear sala, unir jugador, iniciar, iniciar ronda, respondre, revelar, marcar i finalitzar; verificar el flux en mode simple.
- [x] 4.2 Executar les proves existents de `hitster-bso`, playback, wizard i persistència i corregir qualsevol regressió; verificar que Hitster BSO conserva el catàleg i les preguntes actuals.
- [x] 4.3 Executar `openspec validate "afegir-hitster-musical" --strict` i revisar que totes les especificacions, escenaris i tasques siguin vàlids abans d’aplicar el canvi.
