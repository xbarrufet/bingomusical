# Proposal

## Why

Hitster Musical depèn actualment d’un catàleg curat i persistent, però una partida de Hitster pot partir de qualsevol playlist que l’organitzador tingui a Spotify. Cal un joc separat que pugui validar cada cançó sota demanda amb MusicBrainz, sense haver d’importar ni enriquir tota la playlist abans de començar.

## What Changes

- Afegir el joc `hitster-custom`, basat en una playlist de Spotify seleccionada per l’organitzador.
- Preparar cada cançó just abans de reproduir-la consultant MusicBrainz i reutilitzant una cache per `spotify_id`.
- Acceptar només coincidències prou fiables, descartar versions alternatives o ambigües i saltar automàticament a la següent cançó.
- Fer servir sempre l’any de publicació més antic disponible per a la coincidència acceptada.
- Evitar que una mateixa cançó aparegui més d’una vegada dins la partida.
- Aplicar un limitador global, cache, reintents amb backoff i gestió d’errors de quota de MusicBrainz.
- Identificar les peticions a MusicBrainz amb el correu de l’administrador autenticat.
- Mostrar al pas de selecció de playlist que MusicBrainz és un servei gratuït, que s’utilitzarà per verificar les cançons i que s’enviarà el correu de l’administrador com a contacte tècnic.
- Reutilitzar el playback Hitster, inclòs l’inici aleatori i la pausa al deadline, sense modificar BSO ni Hitster Musical curat.

## Capabilities

### New Capabilities

- `hitster-custom-game`: Partides Hitster basades en playlists de Spotify amb preparació MusicBrainz sota demanda, filtratge de qualitat i salt de cançons no vàlides.

### Modified Capabilities

- `game-creation-wizard`: El wizard ofereix Hitster Custom, permet seleccionar una playlist sense convertir-la en catàleg i mostra l’avís de MusicBrainz i del servei gratuït.
- `hitster-bso-playback`: El playback aleatori i la pausa automàtica al deadline també s’apliquen a Hitster Custom, mantenint l’aïllament respecte dels altres jocs.

## Impact

- Backend: nou tipus de joc, preparador MusicBrainz, cache de metadades, selecció de candidates i estat de cançó preparada o descartada.
- Integració: consultes a `musicbrainz.org` amb `User-Agent` identificat pel correu de l’administrador, limitació de freqüència, `Retry-After` i backoff.
- Frontend: nova opció del wizard, selecció de playlist i missatge informatiu sobre MusicBrainz.
- Partides: la playlist queda associada a la sala, però les dades MusicBrainz es resolen just-in-time; una ronda només es crea quan hi ha una coincidència vàlida i reproduïble.
- Tests: proves de matching, any més antic, exclusió de versions, cache, errors de quota, salt de candidates i regressió de BSO/Hitster Musical.
