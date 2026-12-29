# Tasks

## 1. Inici aleatori

- [x] 1.1 Afegir una funció de càlcul d’offset aleatori basada en durada i `songSeconds`; verificar zero per pistes sense durada i límit que conserva tota la finestra.
- [x] 1.2 Fer que l’ordre de reproducció accepti `positionMs` opcional i que Hitster iniciï la pista directament en l’offset calculat; verificar-ho amb la prova de Spotify playback.
- [x] 1.3 Desar i exposar l’offset d’inici de la ronda Hitster; verificar que Admin, TV i player reben el mateix valor.

## 2. Pausa al deadline

- [x] 2.1 Fer que el deadline Hitster intenti pausar Spotify una sola vegada abans o durant la revelació; verificar idempotència amb múltiples consultes.
- [x] 2.2 Fer que un error de Spotify no bloquegi la revelació i quedi exposat com avís de playback; verificar el flux amb dispositiu absent.
- [x] 2.3 Verificar que Bingo, Karaoke i Descobriment no canvien el seu comportament de reproducció.

## 3. Proves i regressió

- [x] 3.1 Afegir proves de domini i HTTP per offset, pistes curtes, deadline, pausa idempotent i error de Spotify.
- [x] 3.2 Executar la prova Hitster BSO, les proves Spotify playback i la suite de regressió del mode simple.
- [x] 3.3 Executar `openspec validate "millorar-playback-hitster-bso" --strict` i revisar el diff abans de l’aplicació.
