# Tasks

## 1. Backend

- [x] 1.1 Afegir a `server/spotify/client.js` una funció que faci sonar una cançó per ID sense partida (valida l'ID amb `spotifyTrackId`, `findDevice` sense preferència, `playOnDevice`); verificar amb Spotify simulat dispositiu actiu, dispositiu adormit i sense dispositiu
- [x] 1.2 Afegir `POST /api/spotify/play-track` i `POST /api/spotify/pause` a `server/routes/spotify.js` (organitzador, 401 `spotify_auth_required` sense connexió, 400 per codi invàlid); verificar els codis d'estat
- [x] 1.3 Test d'API amb Spotify simulat, amb el patró d'autenticació local dels altres tests, i alta a `package.json`

## 2. Frontend

- [x] 2.1 Crear el mòdul compartit de control de reproducció (Play/Pausa, una sola cançó, errors per fila) i registrar-lo als dos service workers amb nova versió de caché
- [x] 2.2 Afegir el botó Play/Pausa a cada fila de la llista BSO i de la de Hits, mantenint l'estat en redibuixar per cerca o filtre; estils i accessibilitat (`aria-label`, `aria-pressed`)
- [x] 2.3 Verificar manualment amb Spotify real: reproduir, pausar, canviar de cançó, sense dispositiu i amb Spotify desconnectat, a les dues pantalles

## 3. Documentació i revisió

- [x] 3.1 Documentar els dos endpoints a `docs/tecnic.md`
- [x] 3.2 Executar lint/prettier i `openspec validate reproduir-canco-settings`
