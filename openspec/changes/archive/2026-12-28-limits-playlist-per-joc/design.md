# Design

## Context

Vegeu `proposal.md` per a la motivació. L'estat actual rellevant:

- `config.js` defineix `minimumPlaylistSongs()` / `maximumPlaylistSongs()` (25 i 90 per defecte, via `BINGO_MIN_PLAYLIST_SONGS` / `BINGO_MAX_PLAYLIST_SONGS`) i el rang s'aplica en quatre llocs, tots independents del joc: `assertPlaylistSize` a `game-service.js` (crear, `startGame`, `changePlaylist`), `listSpotifyPlaylists` (amaga en silenci les playlists fora de rang), `loadSpotifyPlaylist` (llança si les cançons úniques són fora de rang) i el catàleg públic (`playlistSongs`).
- El wizard carrega `/api/spotify/playlists` una sola vegada en arrencar, abans de triar el joc, i `playlistIssue` només desactiva les que no cobreixen la graella del Bingo.
- Els jocs es descriuen a `games-catalog.js` (`bingo`, `discovery`, `hitster` no disponible). Descobriment ja té `usesPlayers: false` i `maxSongs` igual a la mida de la playlist.
- `loadSpotifyPlaylist` també es crida en crear Descobriment, en iniciar un Bingo i en precarregar lletres.

## Goals / Non-Goals

**Goals:**
- Que el rang sigui una propietat declarada pel joc, de manera que un joc nou (Hitster) se n'hereti l'absència sense tocar cap `if` per tipus.
- Que l'organitzador vegi quin rang s'aplica i per què falten playlists.
- Que Descobriment funcioni amb qualsevol mida de playlist.

**Non-Goals:**
- Mostrar les playlists fora de rang desactivades (amb el filtre activat s'amaguen).
- Canviar el màxim del Bingo (continua en 90) ni la importació per URL.
- Paginar o virtualitzar la llista de Descobriment a la TV (ja ajusta la mida del text).

## Decisions

### 1. `playlistLimits` a la definició del joc

Cada definició de `games-catalog.js` té `playlistLimits`: una funció que retorna `{ min, max }` o `null` si el joc no té rang. El Bingo retorna els valors de `config.js` (llegits a cada crida, perquè els tests canviïn l'entorn); Descobriment i Hitster hi posen `() => null`. Un helper `playlistLimitsFor(gameType)` el resol, i el catàleg públic exposa `playlistLimits` per joc (substitueix `playlistSongs`).

*Alternativa descartada*: un `if (gameType === 'bingo')` a cada lloc. Obliga a recordar-lo al Hitster i escampa la regla.

### 2. Validació única: `assertPlaylistSize(count, limits)`

`assertPlaylistSize` rep el rang del joc. Amb rang manté el missatge actual («La playlist ha de tenir entre X i Y cançons») per sota del mínim (per sobre del màxim, el Bingo retalla; vegeu la decisió 6); sense rang només exigeix `count >= 1` («La playlist no té cap cançó»). `createGame`, `startGame` i `changePlaylist` passen el rang del joc de la partida; aquestes dues últimes són només del Bingo però no ho assumeixen.

### 3. Llistat i càrrega de playlists amb rang opcional

- `listSpotifyPlaylists(organizerId, limits)` filtra per `limits` si n'hi ha; sense rang només descarta les de 0 cançons. Per defecte (sense paràmetre) usa el rang del Bingo, així que una crida antiga no canvia de comportament.
- `GET /api/spotify/playlists?gameType=` resol el rang amb `playlistLimitsFor`; un `gameType` desconegut respon 400. Sense paràmetre = Bingo.
- `loadSpotifyPlaylist(url, organizerId, limits)` només comprova el rang si se li passa. Els crides de Descobriment no en passen; `startGame` i `prefetchLyricsFor` passen el rang del joc de la partida, perquè un Bingo continuï protegit si les cançons úniques són menys que les del llistat (duplicats).
- `POST /api/playlists/import` deixa de validar el rang: el valida la creació.

### 4. Wizard: carregar al pas 2, per joc

`renderStep2` crida `ensurePlaylists()`, que recorda per a quin `gameType` ha carregat (`playlistsFor`) i només refà `GET /api/spotify/playlists?gameType=…` si ha canviat, amb `showLoading` mentre carrega (es manté l'indicador de `loading-feedback`). El rang surt de `gameDef().playlistLimits` i s'usa per a `playlistIssue` i per a l'avís; si el rang és `null`, `playlistIssue` només aplica el mínim de la graella quan el joc té cartró.

L'avís és un paràgraf fix a sobre de la llista, amb el text del rang o «Es mostren totes les teves playlists». Si la llista queda buida, el missatge de «sense playlists» repeteix el rang.

### 5. Cerca i filtre de quantitat al pas 2

El wizard demana el llistat sempre amb `limits=off` (el servidor només descarta les buides) i aplica al navegador: el filtre de text (nom i descripció, sense majúscules) i, si el joc té rang i el checkbox «Filtre min–max» està actiu (per defecte), el rang. Cercar o canviar el checkbox només repinta la llista i l'avís (no el pas sencer, per no perdre el focus). El checkbox només controla la visibilitat: desactivat, també es poden triar les playlists de més del màxim (es retallen, vegeu la decisió 6) i el pas 2 ho avisa. Sense rang de joc no hi ha checkbox.

### 6. Bingo: el màxim retalla a l'atzar

El rang del Bingo té dos significats: el **mínim rebutja** (`La playlist ha de tenir entre X i Y cançons`) i el **màxim retalla**. Quan les cançons es carreguen a la partida (en crear si la playlist ja té cançons, o en iniciar si és de Spotify) i n'hi ha més que el màxim, se'n tria el màxim a l'atzar (barreja Fisher-Yates sobre les cançons úniques) i `game.playlist.songs` i `maxSongs` queden amb aquesta selecció. El sorteig es fa una sola vegada i es desa amb la partida, perquè no canviï si es recarrega. `assertPlaylistSize` ja no rebutja per sobre del màxim al Bingo; els jocs sense rang no retallen mai. Cap camp nou a `config`: no cal migració.

*Alternativa descartada*: un flag `ignorePlaylistLimits` que desactivava el rang per partida; deixava partides de Bingo amb centenars de cançons i un cartró que no les aprofita.

## Risks / Trade-offs

- [Playlists molt llargues a Descobriment: més pàgines a Spotify (50 per petició) i més temps de càrrega en crear la partida] → Es mostra l'indicador de càrrega ja existent; una playlist de 1000 cançons són ~20 peticions.
- [La llista de la TV amb centenars de cançons queda amb text molt petit] → És el comportament actual d'ajust de mida; si molesta, es resol en un canvi apart.
- [Quedar-se a 90 mentre es parla de «25 i 100»] → El valor és configurable (`BINGO_MAX_PLAYLIST_SONGS`) i l'avís el llegeix del servidor, així que canviar-lo no toca el client.
- [Una crida antiga sense `gameType` a `/api/spotify/playlists` filtra com el Bingo] → És el comportament anterior, per compatibilitat.

## Migration Plan

Sense migracions ni dades noves. Desplegar backend i frontend junts (el client nou llegeix `playlistLimits`; si el servidor és antic, no el té). Revertir és tornar al desplegament anterior.
