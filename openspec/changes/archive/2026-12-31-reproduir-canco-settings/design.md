# Design

## Context

Les partides ja reprodueixen a Spotify amb `playSpotifySong` (necessita una partida i un dispositiu triat), `findDevice` (tria dispositiu actiu o primer no restringit) i `playOnDevice` (transfereix i reintenta si el dispositiu dorm). `pauseSpotify` existeix però no té endpoint. Els catàlegs ja tenen `spotifyId` per fila i el parser `spotifyTrackId`.

## Decisions

1. **Reproducció al dispositiu Spotify** (decidit amb l'usuari), no embed: sona la cançó sencera i és coherent amb les partides. Cost: cal Premium i un dispositiu obert.
2. **Endpoints sota `/api/spotify`**: `POST play-track { spotifyId }` i `POST pause`. Tots dos exigeixen organitzador i, si no hi ha connexió, responen 401 `spotify_auth_required` com `GET devices`. No es consulta la cançó a Spotify: es construeix la URI `spotify:track:<id>` des de l'ID validat.
3. **Dispositiu**: sense partida, `findDevice(organizerId)` sense preferència; el mateix error de «Obre Spotify...» que ja es mostra a les partides.
4. **Estat al frontend**: un petit mòdul compartit (`public/js/admin/track-player.js`) manté `playingKey` global; Play crida l'endpoint, marca la fila i, en acabar la cançó, no hi ha polling: es fa servir la durada si l'endpoint la retorna per tornar el botó a Play, i en cas contrari el botó queda en Pausa fins que l'usuari el premi (pausar és idempotent). Els errors es mostren com a missatge breu a la fila.
5. **Re-render**: les llistes es redibuixen en cercar o filtrar; el mòdul guarda l'estat per `spotifyId` perquè el botó mantingui Pausa després de redibuixar. En editar una fila el seu botó no es mostra, però la música continua.
6. **Icones**: triangle (▶) i pausa (⏸) com a text accessible amb `aria-label` i `aria-pressed`.
7. **Tests**: Spotify simulat amb `SPOTIFY_TEST_ACCESS_TOKEN` i `fetch` substituït, com a `hitster-soundtracks-test.js`.

## Risks

- Dispositiu inactiu o dormit: es reutilitza el reintent de `playOnDevice`; si falla, error clar.
- Si l'organitzador canvia el volum o reprodueix altra cosa al dispositiu, l'estat del botó pot divergir; és acceptable per a una previsualització puntual.
- Una partida en curs al mateix dispositiu es veuria interrompuda; no es bloqueja, però es documenta.
