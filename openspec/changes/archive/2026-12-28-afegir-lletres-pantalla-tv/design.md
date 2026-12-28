# Design

## Context

- La TV fa polling cada 1,2 s a `GET /api/games/:id?view=screen`, i el servidor oculta les dades de les cançons no revelades.
- `draw` crida `playSpotifySong` (sempre `position_ms: 0`) i no guarda l'instant d'inici.
- Les partides de playlists de Spotify es creen **sense cançons**; aquestes es carreguen en iniciar la partida (`game.playlist.songs` buit fins aleshores).
- Es desplega a Vercel (serverless): no hi ha disc persistent i una petició té un límit de temps curt.
- La configuració de partida viu a `games.game_config` (jsonb) i `games-catalog.js` aplica defaults i validació.

## Goals / Non-Goals

**Goals:**
- Lletra sincronitzada per línia a la TV, amb precisió d'uns ±0,5 s.
- Precàrrega amb progrés visible que no bloqueja l'inici.
- Una cache que eviti repetir peticions externes.

**Non-Goals:**
- Sincronització paraula a paraula (LRCLIB gairebé no l'ofereix).
- Mostrar la lletra als mòbils dels jugadors.
- Triar la propera cançó abans d'hora.
- Editar les lletres manualment.

## Decisions

**1. LRCLIB sense clau.** L'API és pública i no autentica. `LCRLIB_APPLICATION_KEY` es deixa de banda. *Alternativa*: Musixmatch o Genius, descartades per clau, quotes i llicència.

**2. Cache a Supabase (`song_lyrics`), no a disc.** Clau: `spotify_track_id` si existeix, o artista + títol normalitzats (mateixa normalització que `normalizeText`). Camps: `synced_lrc`, `plain`, `status` (`found`/`not_found`), `source`, `fetched_at`. Només el backend hi accedeix (service role). *Alternativa*: fitxers locals, que no persisteixen a Vercel.

**3. Precàrrega orquestrada pel client.** El client crida `POST /api/games/:id/lyrics/prefetch` repetidament (lots de ~5) i en llegeix `{ done, total, found, missing }`. Així cada petició és curta i el comptador és real. *Alternativa*: una sola petició llarga, que podria superar el límit de temps; o un *job* en segon pla, que a Vercel no es pot garantir.

**4. El prefetch carrega la playlist si és buida.** Com que una playlist de Spotify no té cançons fins a l'inici, el primer lot les carrega amb `loadSpotifyPlaylist` i les desa a la partida. En iniciar, la partida ja les té i no les torna a carregar. Si no hi ha cançons ni es poden carregar, retorna `total: 0` sense error.

**5. Cerca per durada, amb *fallback* a cerca oberta.** Amb `duration_ms` de Spotify es fa `GET /api/get` (tolerància ~2 s). Les playlists locals no tenen durada: es fa `GET /api/search` amb artista i títol i s'agafa la primera amb lletra sincronitzada.

**6. Visibilitat al servidor.** `GET /api/games/:id/lyrics` aplica el mode (`off` / `after-reveal` / `always`) i només retorna la lletra si toca. Mai es filtra al client. La lletra es demana un cop per cançó, no dins del polling.

**7. Rellotge de reproducció.** En fer `draw` es desa `startedAt` a la partida (`playback: { startedAt, pausedMs, pausedAt, offsetMs }`). `pause` i `resume` actualitzen `pausedAt`/`pausedMs`. El servidor retorna el temps ja calculat i la TV interpola amb el seu rellotge entre polls. *Alternativa*: consultar Spotify en cada poll, que és car i amb risc de límit de peticions.

**8. Correcció amb `progress_ms`.** Cada 10-15 s, quan la TV demana la lletra o l'estat, el servidor pot llegir `GET /me/player` i reajustar `startedAt`. Si falla, es continua amb el rellotge propi. Hi ha un decalatge manual ±0,5 s per partida (`offsetMs`).

**9. Mode per defecte `after-reveal`.** Evita regalar la resposta al bingo. Les partides antigues, sense el camp, es comporten així.

## Risks / Trade-offs

- [LRCLIB cau o va lent] → cache, cache negatiu i *fallback* no bloquejant; la TV mostra la vista habitual sense lletra.
- [Versió equivocada (directe, remix)] → coincidència per durada; amb cerca oberta es pren la primera i pot fallar. S'accepta.
- [Deriva de 0,3-1,5 s o un *seek* manual a Spotify] → correcció puntual amb `progress_ms` i decalatge manual.
- [Copyright de les lletres] → ús privat de la partida, sense API pública que les exposi; la cache només és accessible pel backend.
- [Cançó extreta abans d'acabar la precàrrega] → es cobreix amb la càrrega puntual en paral·lel al `play`.
- [Límit de peticions de Spotify per la lectura de posició] → freqüència baixa (10-15 s) i només mentre la TV mostra lletra.

## Migration Plan

1. Aplicar la migració de `song_lyrics`.
2. Desplegar el backend: les partides antigues no tenen `lyrics` i es tracten com a `after-reveal`.
3. Rollback: treure el selector i les rutes; la taula pot quedar sense afectar res més.
