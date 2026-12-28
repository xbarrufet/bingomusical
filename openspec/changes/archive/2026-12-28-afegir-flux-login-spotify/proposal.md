# Proposal

## Why

La portada actual mostra `Login` però no ofereix un pas d’autenticació clar abans de demanar Spotify. Cal separar l’accés de l’usuari i la connexió musical en dues passes comprensibles: validar primer el compte de Bingo Musical i connectar després el compte de Spotify.

## What Changes

- Fer que el botó `Login` obri una pantalla o formulari d’autenticació amb usuari/correu i contrasenya.
- Mantenir una opció separada `Continuar amb Google` dins del mateix formulari.
- Mostrar errors de credencials o de Google dins del formulari sense perdre la pantalla.
- Després d’una autenticació correcta, mostrar el pas de connexió amb Spotify.
- Oferir el botó de connexió de Spotify i, quan la connexió sigui correcta, portar l’usuari a l’estat de `Nova Partida`.
- Si Spotify ja està connectat, no tornar a demanar credencials i permetre continuar directament.
- Conservar els endpoints i fluxos OAuth existents, sense modificar el model d’usuaris.

## Capabilities

### New Capabilities

- `login-flow`: Flux seqüencial d’autenticació de l’organitzador i connexió posterior amb Spotify.

### Modified Capabilities

Cap.

## Impact

- `public/app.js`: separació dels estats de login i Spotify, formulari d’autenticació i transició al pas de Spotify.
- `public/styles.css`: estil de la pantalla/formulari de login i del pas de connexió amb Spotify.
- `public/index.html`: només si cal ajustar la shell per al nou estat de la portada.
- Es reutilitzen `/api/auth/login`, `/api/auth/signup`, `/api/auth/me`, `signInWithGoogle()` i `connectSpotify()`.
- No calen canvis d’API, base de dades ni dependències noves.
