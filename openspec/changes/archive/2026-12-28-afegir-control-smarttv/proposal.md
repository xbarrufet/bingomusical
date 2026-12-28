# Proposal

## Why

La pantalla de TV només mostra la partida; per pausar, revelar o passar de cançó l'organitzador ha de fer servir el PC o el mòbil. En una sala amb Smart TV, l'organitzador vol controlar la partida directament amb el comandament a distància. Una Smart TV és un dispositiu independent, sense sessió d'organitzador ni teclat còmode, i no es pot iniciar-hi un login a Google o Spotify; cal una manera de vincular-la a la partida amb poc esforç a la TV.

## What Changes

- Nova entrada `/smarttv`, paral·lela a `/player`. Obre-la una TV i mostra un codi de vinculació curt, sense cap login.
- El panell d'administració de la partida (PC i mòbil) afegeix l'acció "Vincular TV": l'organitzador escriu el codi que veu a la TV i la TV queda lligada a la partida.
- Un cop vinculada, la TV mostra la mateixa informació que la pantalla actual (cançó, QR, lletra, llista de Descobriment) i hi afegeix una barra de controls navegable amb el comandament: Pausa, Reprèn, Revela i Nova cançó, més l'ajust de la sincronització de la lletra (− 0,5 s / + 0,5 s) quan la partida té lletra.
- La vinculació dona a la TV un token de control limitat a aquella partida i a les accions `pause`, `resume`, `reveal`, `draw` i l'ajust de la sincronització de la lletra (`lyrics/offset`). No pot crear ni tancar partides, ni tocar Spotify, ni accedir al compte de l'organitzador.
- El token es revoca en tancar o acabar la partida; la TV torna llavors a mostrar un codi nou. Una TV que es reinicia a mitja partida es manté vinculada.
- Funciona igual a les partides de Descobriment, que no tenen sala: el codi de vinculació és independent del codi de sala.
- El codi de vinculació és diferent del codi de sala (que coneixen tots els jugadors) i és temporal.
- La pantalla pública `/?screen=<id>`, quan la obre un navegador amb sessió d'organitzador, també mostra l'ajust de la sincronització de la lletra.
- A Descobriment amb la llista visible, la llista mostra totes les cançons (s'ajusta la mida perquè hi càpiguin) i ja no es repeteixen les cançons descobertes sota el QR.
- No canvia res del que hi ha: l'URL pública `/?screen=<id>`, el popup i el botó "Obre pantalla" es mantenen per a l'ús des del PC o amb la pantalla en mirall.

## Capabilities

### New Capabilities
- `smarttv-control`: vinculació d'una Smart TV a una partida mitjançant un codi i control limitat de la partida des de la TV (token, accions permeses, revocació, vista amb controls).

### Modified Capabilities
- `admin-player-entrypoints`: afegeix l'entrada `/smarttv` i l'acció "Vincular TV" al panell d'administració.
- `game-lifecycle`: les accions `pause`, `resume`, `reveal`, `draw` i `lyrics/offset` també s'accepten amb un token de control de TV vinculat a la partida; aquest token es revoca en tancar o acabar la partida.
- `discovery-game`: la llista de la zona de la lletra mostra totes les cançons (requisit nou), i sota el QR ja no hi ha l'historial de descobertes quan la llista és visible.

## Impact

- `public/app.js` i `public/styles.css`: nova entrada `/smarttv` (codi, vinculació, barra de controls amb focus per a comandament), botó "Vincular TV" als panells d'administració, reús de `screenView`.
- `server/routes/games.js` i `server/services/game-service.js`: autorització alternativa a les accions de l'organitzador amb token de TV.
- `server/routes` i `server/db`: noves rutes i persistència de sessions de TV i codis de vinculació, que han de funcionar també en mode simple i a Vercel.
- `server/http.js`: `/smarttv` com a ruta shell (`vercel.json` ja reescriu tot el que no és `/api/`).
- Sense dependències noves. La reproducció i el rellotge de lletra continuen al servidor, sense canvis.
- Fora d'abast: login de l'organitzador des de la TV, creació de partides des de la TV, ocultar o retirar `/?screen=<id>`.
