# Tasks

## 1. Backend: selecció de dispositiu

- [x] 1.1 Fer que `findDevice` accepti un dispositiu preferit i retorni si ha caigut al fallback; verificar-ho amb tests a `scripts/spotify-playback-test.js` (preferit present, absent, restringit, sense preferit)
- [x] 1.2 Passar el `deviceId` de la partida a `playSpotifySong` i `playerCommand` (Bingo, Discovery, Karaoke, pausa i represa) i exposar l'avís de fallback; verificar amb tests que la crida de Spotify va al `device_id` triat
- [x] 1.3 Afegir `GET /api/spotify/devices` amb llista normalitzada i 401 sense sessió o connexió; verificar amb test de ruta
- [x] 1.4 Afegir l'acció d'organitzador `device` (valida contra Spotify, desa a `game_config`, accepta `null`), fora de `TV_ACTIONS`; verificar que la TV rep 403 i que un dispositiu invàlid dona 400
- [x] 1.5 Persistir i hidratar `deviceId` a `server/db/repositories.js` i incloure'l, amb `playbackWarning`, a la vista d'admin de la partida; verificar que es conserva en recuperar la partida

## 2. Frontend: selector a la pantalla de control

- [x] 2.1 Afegir selector de dispositiu amb «Automàtic», botó de refrescar i dispositius restringits deshabilitats a la pantalla de control, amb estils; verificar-ho manualment al navegador
- [x] 2.2 Mostrar l'avís de dispositiu no disponible quan la resposta porta `playbackWarning`; verificar-ho tancant la pestanya del dispositiu triat i traient una cançó
- [x] 2.3 Actualitzar `docs/funcional.md` i `docs/tecnic.md` (selector, fallback, endpoints) i verificar que la secció «Spotify obert en algun dispositiu» reflecteix la nova tria
