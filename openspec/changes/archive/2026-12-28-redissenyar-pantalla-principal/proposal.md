# Proposal

## Why

La pantalla principal actual prioritza directament el formulari de creació de partides i no presenta una entrada clara ni coherent amb la identitat visual del projecte. Cal convertir-la en una portada centrada en el logo, l’estat de l’usuari i l’estat de connexió amb Spotify, mantenint accessibles les accions principals segons el context de la sessió.

## What Changes

- Redissenyar la pantalla principal amb `public/imgs/bingo_background.jpeg` com a fons visual i els logos existents de Bingo Musical.
- Afegir una top bar amb el logo petit a la dreta, el nom de l’usuari i l’estat de sessió.
- Afegir un botó de Spotify amb el text `Reconnecta`, verd quan Spotify està connectat i gris quan està desconnectat.
- Crear una zona central amb el logo gran de Bingo Musical i una única acció contextual:
  - `Login` si l’usuari no està autenticat.
  - `Nova Partida` si l’usuari està autenticat i Spotify està connectat.
  - `Reconnecta a Spotify` si l’usuari està autenticat però Spotify no està connectat.
- Conservar el flux existent de login i de creació de partida darrere de les accions corresponents, sense canviar l’API d’autenticació ni la connexió OAuth de Spotify.
- Fer que la composició s’adapti a mòbil i es mantingui llegible sobre la imatge de fons.

## Capabilities

### New Capabilities

- `home-screen`: Presentació de la pantalla principal i accions contextuals segons l’estat d’autenticació i Spotify.

### Modified Capabilities

Cap.

## Impact

- `public/index.html`: estructura base de la top bar i contenidor de la portada.
- `public/app.js`: renderitzat de la pantalla inicial, lectura dels estats `/api/auth/me` i `/api/spotify/status`, i navegació cap al login o la creació de partides.
- `public/styles.css`: fons, top bar, estats del botó Spotify, composició central i responsive.
- `public/imgs/bingo_background.jpeg`, `public/imgs/bingo_logo.png` i `public/imgs/bingo_logo_icon.png`: assets visuals reutilitzats; no es modifiquen.
- No calen canvis d’API, base de dades ni dependències noves.
