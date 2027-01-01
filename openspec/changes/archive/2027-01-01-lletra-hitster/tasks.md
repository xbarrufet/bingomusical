# Tasks

Prerequisit: `unificar-api-rondes` implementat.

## 1. Servidor: mode de lletra a Hitster

- [x] 1.1 Fer que `lyricsMode` retorni `after-reveal` per a `hitster-bso` i `hitster-hits` (`server/lyrics/lyrics.js`) i verificar amb un test que Bingo/Descobriment conserven el seu mode i que Hitster no llegeix `config.lyrics`
- [x] 1.2 Test de `lyricsPayload` per a una ronda Hitster: sense revelar no retorna lletra, revelada amb lletra la retorna, sense lletra (LRCLIB `not_found`) retorna `available: false`, i en nova ronda torna a no mostrar-la
- [x] 1.3 Comprovar que `syncPlayback` i el `GET /api/games/:id/lyrics` funcionen per a Hitster (test amb partida Hitster amb `playback` actiu) i que el wizard/config de Hitster no accepta ni guarda `lyrics`

## 2. TV: zona de lletra a Hitster

- [x] 2.1 Comprovar que `createLyricsZone` (ja migrada a `round` per `unificar-api-rondes`) no conserva cap supòsit de Bingo (p. ex. llista de cançons de Descobriment) que trenqui a Hitster; verificar amb els tests existents de la TV
- [x] 2.2 Muntar la zona de lletra a l'adaptador de Hitster (`public/js/screen/adapters/hitster.js`): a Hits, la lletra substitueix `hitster-tv-info` quan la ronda és revelada i hi ha lletra; sense lletra es veu la informació. Verificar a mà amb una partida Hits revelada
- [ ] 2.3 Revisar els llocs que fan `config.lyrics !== 'off'` (p. ex. `tv-controls.js`) perquè `undefined` a Hitster no activi l'ajust de sincronització sense lletra; verificar que l'ajust ± 0,5 s només apareix amb lletra sincronitzada

## 3. TV: swap d'informació i lletra a BSO

- [ ] 3.1 Afegir l'estat local `info | lyrics` a l'adaptador de BSO, amb valor `info` per defecte i a cada ronda nova, i pintar el panell corresponent a la franja; verificar amb un test de la lògica d'estat
- [x] 3.2 Afegir el control de swap a la barra de la TV vinculada (`public/js/screen/tv-controls.js`), visible només a BSO, ronda revelada i lletra disponible, navegable amb el comandament i sense cap petició al servidor; verificar que no apareix a Hits, Bingo ni Descobriment
- [x] 3.3 Comprovar que la TV vinculada no envia cap acció nova i que el token de control no canvia (test d'autorització existent de `smarttv-control` continua passant)

## 4. Lletres del catàleg BSO

- [x] 4.1 Fer que `lyricsKey` usi `spotify:<id>` per a cançons amb `spotifyId` (i artista i títol només sense id); verificar amb un test que una lletra desada amb aquesta clau es llegeix sense cap petició a LRCLIB en Hitster i en Bingo
- [x] 4.2 Crear `tools/catalog-prep/backfill_lyrics.py` (simulacre per defecte, `--apply`, salta les ja trobades, informa de trobades, no trobades i dubtoses); verificar amb `--help`, un simulacre sobre el catàleg real i la lògica de coincidència amb un test local de casos (títol net, durada, dubtosa)
- [x] 4.3 Cercar la lletra en segon pla en desar una BSO nova a l'alta guiada, sense retardar ni fer fallar el desat; verificar amb un test que falla/limita LRCLIB i l'entrada es desa igualment
- [x] 4.4 Documentar l'script a `docs/tecnic.md` i verificar que la comanda documentada s'executa tal com s'escriu

## 5. Revisió manual de lletres a Settings

- [x] 5.1 Afegir a `server/db/repositories-*.js` una funció per esborrar un registre de lletra i fer que `writeLyricsCache` admeti `source`; verificar amb un test als dos repositoris que esborrar torna la clau a «pendent»
- [x] 5.2 Afegir els endpoints de lletra per entrada a `server/routes/hitster-soundtracks.js` (estat, cerca de candidats, desar o marcar sense lletra, esborrar) només per a organitzador; verificar amb tests de servidor (cerca amb LRCLIB simulat, desar per id, marcar sense lletra, esborrar i 401 sense sessió)
- [x] 5.3 Incloure l'estat de la lletra a la llista de BSO (consulta única a `song_lyrics`) i el filtre per estat; verificar amb un test que la llista retorna amb lletra, sense lletra i pendent
- [ ] 5.4 Columna d'estat, filtre i panell de cerca manual a `public/js/admin/settings.js` (títol i artista editables, candidats amb vista prèvia, triar, marcar sense lletra, esborrar); verificar a mà amb una dubtosa, una lletra falsa i una cançó sense lletra
- [x] 5.5 Documentar la revisió manual a `docs/tecnic.md` i verificar que els endpoints documentats existeixen

## 6. Integració

- [x] 6.1 Executar `npm test` i `openspec validate lletra-hitster --strict` sense errors
- [ ] 6.2 Prova manual a la TV: Hits revelada amb lletra, BSO revelada amb swap en els dos sentits, cançó sense lletra (sense swap) i nova ronda (torna a informació)

## Workflow follow-up

- Arxivar el change i sincronitzar les specs (`openspec-archive-change`) un cop verificada la prova manual.
