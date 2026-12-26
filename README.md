# Bingo Musical

MVP d’un bingo musical amb pantalla d’organitzador i cartrons interactius per mòbil.

## Arrencar-lo

Cal tenir Node.js 18 o superior instal·lat:

```bash
npm start
```

Obre `http://localhost:3000` a la pantalla de l’organitzador.

Per jugar des de mòbils de la mateixa xarxa Wi‑Fi, obre l’aplicació amb la IP local de l’ordinador, per exemple `http://192.168.1.25:3000`. El QR de la sala farà servir automàticament aquesta adreça.

## Configuració de Spotify

Omple `config.env` amb `SPOTIFY_CLIENT_ID` i `SPOTIFY_CLIENT_SECRET` de Spotify for Developers. El secret es llegeix només al servidor i no s’ha de compartir ni pujar al repositori.

Configura també aquesta Redirect URI al dashboard de Spotify:

```text
http://127.0.0.1:3000/callback
```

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
