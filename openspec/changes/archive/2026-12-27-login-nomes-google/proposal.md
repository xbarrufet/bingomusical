# Proposal

## Why

L'accés d'organitzador ofereix correu/contrasenya i Google, però es vol que Google sigui l'únic mètode. El formulari actual afegeix soroll, una superfície d'atac (login i registre amb contrasenya) i un pas extra abans d'arribar a Google.

## What Changes

- El botó **Login** de la pantalla d'inici mostra el logo de Google i el text "Login amb Google".
- En prémer-lo (sense sessió), s'inicia directament l'OAuth de Google; ja no s'obre cap panell intermedi.
- S'elimina el formulari de correu i contrasenya (Entrar / Crear compte) i el botó secundari "Continuar amb Google" de la pantalla d'inici.
- L'accés a Spotify des de la barra superior, sense sessió, també inicia directament Google.
- **BREAKING**: s'eliminen `POST /api/auth/login` i `POST /api/auth/signup`. Els comptes de correu/contrasenya existents ja no podran entrar.
- Acabat el login, l'usuari torna a la pantalla d'inici i **no** es crea cap partida automàticament; només amb "Nova Partida".
- Es manté el panell "Sessió d'organitzador activa" amb "Tancar sessió" quan hi ha sessió.

## Capabilities

### New Capabilities

### Modified Capabilities
- `organizer-auth`: es retira el login i registre amb correu i contrasenya; s'afegeix el login amb Google com a únic mètode d'accés.

## Impact

- Frontend: `public/app.js` (`home()`: botó, panell de login, handlers), `public/styles.css` (botó amb logo).
- Backend: `server/routes/auth.js` (retirar `login` i `signup`).
- Sense canvis a la BD. Els comptes Google ja existeixen a Supabase Auth.
