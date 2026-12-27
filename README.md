# Bingo Musical

MVP d’un bingo musical amb pantalla d’organitzador i cartrons interactius per mòbil.

## Arrencar-lo

Cal tenir Node.js 18 o superior instal·lat:

```bash
npm start
```

Per executar la comprovació smoke de l’MVP:

```bash
npm run test:smoke
```

La fase 1 de Vercel afegeix la configuració estàtica i una Function de salut. Es pot validar localment amb:

```bash
npm run test:vercel-health
```

El frontend es desplega des de `public/` i les rutes de pantalla fan fallback a `index.html`. La fase 2 reutilitza les mateixes rutes a través de `api/index.js`; la fase 4 consolida el model persistent de Supabase i la fase 5 migrarà l’estat de les rutes fora de memòria.

El backend està separat per responsabilitats: `server.js` és només el bootstrap, `server/http.js` serveix l’HTTP i els fitxers estàtics, `server/api.js` conté les rutes, i `server/spotify.js`, `server/game.js` i `server/playlists.js` encapsulen els dominis corresponents.

L’estructura v2 és:

```text
server/
  auth/organizer-auth.js
  db/supabase.js
  db/repositories.js
  routes/groups.js
  routes/games.js
  routes/playlists.js
  routes/spotify.js
  services/group-service.js
  services/game-service.js
  services/playlist-service.js
  services/spotify-service.js
```

Els mòduls plans antics es mantenen com a compatibilitat durant aquesta fase i es retiraran quan acabem de moure tota la implementació dels serveis.

Hi ha tres entrades dins del mateix domini (a Vercel, `https://<projecte>.vercel.app`):

| URL | Per a qui | Comportament |
|---|---|---|
| `/admin` (i `/`) | Organitzador des de PC | En crear la partida s'obre la pantalla TV (projectable) amb el QR per entrar; el botó «Obrir pantalla» és sempre visible. No és instal·lable com a PWA. |
| `/admin/mobile` | Organitzador només amb el mòbil | Sense pantalla TV ni QR: es mostra el codi de sala en gran. Instal·lable com a PWA. |
| `/player` | Jugadors, des del mòbil | Entren amb nom i codi de sala. Instal·lable com a PWA. |

En local, el mateix: `http://localhost:3000/admin`, `/admin/mobile` i `/player`.

Un jugador pot entrar de tres maneres equivalents, que acaben al mateix formulari amb el codi omplert:

1. Escrivint el codi de sala a `/player`.
2. Escanejant el QR amb la càmera del mòbil i obrint l'enllaç (`/player?room=<codi>`).
3. Prement «Escaneja QR» dins de Player i apuntant a la pantalla TV.

El QR es genera al navegador (`public/vendor/qrcode.js`) i l'escàner usa `public/vendor/jsQR.js`; cap codi de sala surt cap a serveis externs. La càmera només funciona sobre HTTPS o `localhost`: amb `http://192.168.x.x` el botó d'escaneig mostra un avís i cal escriure el codi o fer servir la càmera nativa.

Si s'usa Google Auth des de `/admin/mobile`, cal afegir `https://<projecte>.vercel.app/admin/mobile` a les Redirect URLs de Supabase (vegeu `docs/fase-6-autenticacio.md`). La Redirect URI de Spotify no canvia (`/api/spotify/callback`).

## Configuració de Spotify

Cada organitzador introdueix el seu `Client ID` i `Client Secret` de Spotify for Developers a l’aplicació (pas «Spotify» de la pantalla principal). El secret es guarda xifrat a Supabase i no es torna a mostrar. A `config.env` només calen `SPOTIFY_TOKEN_ENCRYPTION_KEY`, `SPOTIFY_STATE_SECRET` i `SPOTIFY_REDIRECT_URI` (vegeu `docs/fase-7-spotify-per-organitzador.md`).

Cada organitzador ha de registrar aquesta Redirect URI al dashboard de la seva app de Spotify:

```text
http://127.0.0.1:3000/api/spotify/callback
```

## Creació de partida (wizard)

"Nova Partida" obre un assistent d'una sola pantalla amb tres passos:

1. **Joc i configuració**: Bingo (disponible) o Hitster (marcat com a "Aviat"). Per al Bingo es configura el nombre de **files** (1–6), de **columnes** (3–15) i de **caselles amb cançó per fila** (entre 1 i el nombre de columnes; files × caselles per fila ha de cobrir totes les columnes).
2. **Llista de Spotify**: les playlists massa curtes per a la graella triada (o fora dels límits de mida) apareixen desactivades amb el motiu.
3. **Inici del joc**: es crea la sala, es mostra el codi i els jugadors connectats, i es pot iniciar la partida. La configuració ja no es pot canviar un cop creada la sala.

Els valors per defecte (3 files, 9 columnes, 5 per fila) es poden ajustar amb
`BINGO_NUM_ROWS`, `BINGO_NUM_COLUMS` i `BINGO_NUMBERS_PER_ROW`. Els rangs de
números es reparteixen automàticament entre les columnes a partir del nombre de
cançons disponible. El servidor exposa `GET /api/games/catalog` amb els jocs, els
valors per defecte i els límits; `POST /api/games` accepta `gameType` i `config`
(`{ rows, columns, numbersPerRow }`) i els valida. La partida desa ambdós camps
(migració `202612270005_game_type_config.sql`, a aplicar abans de desplegar).

Prova de la configuració: `npm run test:wizard` (s'executa en memòria, sense tocar Supabase).

## Lletres a la pantalla de TV

La pantalla de TV pot mostrar la lletra de la cançó que sona, amb el vers actiu
il·luminat. L'API de Spotify no retorna lletres, així que es descarreguen
d'[LRCLIB](https://lrclib.net) (format LRC, sincronitzat per línia).

- **No cal cap clau**: LRCLIB és públic. `LCRLIB_APPLICATION_KEY` no s'utilitza.
  `LRCLIB_BASE_URL` només serveix per apuntar a un LRCLIB alternatiu (p. ex. en tests).
- **Mode per partida** (pas 1 del wizard, camp `lyrics` de `game_config`): la casella
  "Mostrar lletra" l'activa o el posa a `off`; activada, es tria `after-reveal` (per defecte) o `always`. El servidor decideix què es
  veu: amb `after-reveal` no serveix la lletra fins que s'ha revelat la cançó.
- **Precàrrega** al pas 3 amb comptador (`POST /api/games/:id/lyrics/prefetch`,
  per lots). No bloqueja "Inici Partida"; si falta alguna lletra, es busca en extreure la cançó.
- **Cache** a la taula `song_lyrics` de Supabase, compartida entre partides, amb cache negatiu.
- **Sincronització**: el servidor desa l'inici de la cançó i el temps en pausa
  (`games.playback`) i el corregeix cada ~12 s amb la posició real de Spotify.
  Si la lletra va avançada o endarrerida, l'admin té els botons ±0,5 s.
- Migració `202612270006_song_lyrics.sql` (taula `song_lyrics` i columna `games.playback`):
  **cal aplicar-la abans de desplegar**, o no es podran extreure cançons.

Prova: `npm run test:lyrics` (en memòria, amb un LRCLIB simulat; no toca Supabase ni la xarxa).

## Flux implementat

- Crear una partida seleccionant una playlist de `public/playlists` i indicant els noms dels jugadors.
- Carregar una playlist directament des de la seva URL de Spotify; les playlists locals continuen disponibles.
- Generar i mostrar un codi de sala.
- Registrar el jugador des de la URL Player amb el seu nom i el codi de sala.
- Entrar un cop la partida ha començat: un nom nou rep un cartró aleatori i un nom existent recupera el seu cartró original, en ambdós casos amb les cançons ja extretes marcades (màxim 40 jugadors).
- Mostrar les playlists disponibles en una taula amb nom, descripció i nombre de temes.
- Generar un cartró aleatori 5×5 amb casella lliure central a partir de la playlist seleccionada.
- Extreure cançons des de la pantalla de control.
- Actualitzar la cançó actual i la llista de jugadors connectats als dispositius.
- Marcar manualment les caselles del cartró des del mòbil.

Les playlists carregades des de Spotify es normalitzen amb els números 1..N segons l’ordre de la playlist. El cartró segueix la graella configurada a la partida (per defecte 3×9 amb 15 cançons) i selecciona cançons aleatòries de qualsevol playlist amb prou cançons disponibles (mínim 25 per defecte).

L’estat es manté en memòria del servidor i les vistes consulten els canvis periòdicament. És una base ideal per afegir persistència, autenticació o WebSockets en una següent iteració.

## Desplegament futur

El pla escollit per a la versió de producció familiar és [Vercel + Supabase](docs/pla-transicio-vercel-supabase.md). El document anterior de Firebase es conserva com a alternativa comparada, però no és l’arquitectura activa.

La documentació de la fase actual és [fase 9 — desplegament a Vercel](docs/fase-9-desplegament.md).
