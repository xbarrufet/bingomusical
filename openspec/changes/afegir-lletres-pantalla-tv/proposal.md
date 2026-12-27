# Proposal

## Why

L'API de Spotify no retorna la lletra de les cançons. A la pantalla de TV només es veu la portada i les dades de la cançó, i el públic no pot seguir ni cantar la música. LRCLIB ofereix lletres sincronitzades per línia sense clau d'API, de manera que es poden mostrar a la TV ressaltant el vers que sona.

## What Changes

- Nova **cache de lletres** (`song_lyrics`) a Supabase, compartida entre partides, amb cache negatiu per a les cançons que LRCLIB no té.
- **Precàrrega de lletres per lots** des del pas 3 del wizard ("Tot a punt"), amb un **comptador de progrés** (fets/total, estimació del temps restant i cançons sense lletra). No bloqueja mai "Inici Partida".
- Nova opció de configuració de partida **`lyrics`** (`off` | `after-reveal` | `always`, per defecte `after-reveal`) al wizard i a `game_config`.
- **Pantalla de TV**: mostra la lletra de la cançó actual i il·lumina la línia activa segons el temps de reproducció.
- El servidor registra l'inici de la cançó, el temps en pausa i una correcció puntual amb la posició real de Spotify.
- Si falta una lletra en fer `draw`, es fa una càrrega puntual com a *fallback* sense bloquejar ni fallar la jugada.
- La clau `LCRLIB_APPLICATION_KEY` de `config.env` no és necessària per a LRCLIB i no es fa servir.

## Capabilities

### New Capabilities
- `song-lyrics`: obtenció des de LRCLIB, cache persistent, precàrrega per lots amb progrés i *fallback* en jugar.
- `tv-lyrics-display`: configuració de la lletra per partida, política de visibilitat al servidor i resaltat sincronitzat a la TV.

### Modified Capabilities
- `spotify-integration`: lectura de la posició de reproducció real (`progress_ms`) per corregir la sincronització.

## Impact

- `server/`: nou servei de lletres, rutes de precàrrega i lletra, `playSpotifySong` (durada i inici), `games-catalog.js` (camp `lyrics`).
- `supabase/migrations/`: nova taula `song_lyrics`.
- `public/app.js` i `styles.css`: selector al wizard, barra de progrés al pas 3 i vista de lletra a la TV.
- Dependència externa: LRCLIB (`lrclib.net`), sense autenticació.
- Depèn del canvi `afegir-wizard-creacio-partida` (`game_config` i wizard), que ja està implementat.
