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

Obre `http://localhost:3000` a la pantalla de l’organitzador.

Per jugar des de mòbils de la mateixa xarxa Wi‑Fi, obre l’aplicació amb la IP local de l’ordinador, per exemple `http://192.168.1.25:3000`. El QR de la sala farà servir automàticament aquesta adreça.

## Configuració de Spotify

Omple `config.env` amb `SPOTIFY_CLIENT_ID` i `SPOTIFY_CLIENT_SECRET` de Spotify for Developers. El secret es llegeix només al servidor i no s’ha de compartir ni pujar al repositori.

Configura també aquesta Redirect URI al dashboard de Spotify:

```text
http://127.0.0.1:3000/api/spotify/callback
```

La graella del cartró es pot personalitzar amb `BINGO_NUM_COLUMS` i
`BINGO_NUM_ROWS`. Per defecte són `9` columnes i `3` files. Cada fila manté
5 números; els rangs de números es reparteixen automàticament entre les
columnes a partir del nombre de cançons disponible.

## Flux implementat

- Crear una partida seleccionant una playlist de `public/playlists` i indicant els noms dels jugadors.
- Carregar una playlist directament des de la seva URL de Spotify; les playlists locals continuen disponibles.
- Generar un codi de sala i un QR d’accés.
- Seleccionar el jugador des del mòbil.
- Mostrar les playlists disponibles en una taula amb nom, descripció i nombre de temes.
- Generar un cartró aleatori 5×5 amb casella lliure central a partir de la playlist seleccionada.
- Extreure cançons des de la pantalla de control.
- Actualitzar la cançó actual i la llista de jugadors connectats als dispositius.
- Marcar manualment les caselles del cartró des del mòbil.

Les playlists carregades des de Spotify es normalitzen amb els números 1..N segons l’ordre de la playlist. El cartró manté la graella 3×9 actual, però selecciona 15 cançons aleatòries de qualsevol playlist amb almenys 25 cançons disponibles.

L’estat es manté en memòria del servidor i les vistes consulten els canvis periòdicament. És una base ideal per afegir persistència, autenticació o WebSockets en una següent iteració.

## Desplegament futur

El pla escollit per a la versió de producció familiar és [Vercel + Supabase](docs/pla-transicio-vercel-supabase.md). El document anterior de Firebase es conserva com a alternativa comparada, però no és l’arquitectura activa.

La documentació de la fase actual és [fase 9 — desplegament a Vercel](docs/fase-9-desplegament.md).
